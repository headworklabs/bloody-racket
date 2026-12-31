#include "Processor.h"
#include "BinaryData.h"

static juce::AudioProcessorValueTreeState::ParameterLayout layout()
{
    using namespace juce;
    AudioProcessorValueTreeState::ParameterLayout l;
    l.add (std::make_unique<AudioParameterChoice> (ParameterID { "mode", 1 }, "Mode", StringArray { "Single", "Multi" }, 0));
    l.add (std::make_unique<AudioParameterChoice> (ParameterID { "engine", 1 }, "Engine", names::engine, 3));
    for (int s = 0; s < engines; ++s)
    {
        auto group = std::make_unique<AudioProcessorParameterGroup> (names::engine[s].toLowerCase(), names::engine[s], " ");
        for (int i = 0; i < dials; ++i)
            group->addChild (std::make_unique<AudioParameterFloat> (ParameterID { names::id (s, i), 1 }, names::engine[s] + " " + names::dial[i], 0.0f, 1.0f, 0.5f));
        group->addChild (std::make_unique<AudioParameterFloat> (ParameterID { names::id (s, levelDial), 1 }, names::engine[s] + " Level", NormalisableRange<float> (-36.0f, 6.0f, 0.1f), -8.0f, AudioParameterFloatAttributes().withLabel ("dB")));
        l.add (std::move (group));
    }
    return l;
}

juce::AudioProcessor::BusesProperties DonkProcessor::buses()
{
    // The main output always carries everything. The others are copies, for mixing engines on tracks of their own.
    auto b = BusesProperties().withOutput ("Donk", juce::AudioChannelSet::stereo(), true);
    for (auto& n : names::engine) b = b.withOutput (n + " only", juce::AudioChannelSet::stereo(), false);
    return b;
}

DonkProcessor::DonkProcessor() : AudioProcessor (buses()), params (*this, nullptr, "donk", layout())
{
    for (int s = 0; s < engines; ++s)
        for (int i = 0; i <= dials; ++i)
            values[(size_t) s][(size_t) i] = params.getRawParameterValue (names::id (s, i));
    multiValue = params.getRawParameterValue ("mode");
    selectedValue = params.getRawParameterValue ("engine");

    // The page and the plugin start from the same file, so a new Donk plays before its window has ever opened.
    json = juce::String::fromUTF8 (BinaryData::defaults_json, BinaryData::defaults_jsonSize);
    const auto page = juce::JSON::parse (json);
    for (int s = 0; s < engines; ++s)
    {
        Knobs k; k.fill (0.5f); float level = -8.0f;
        read (page, s, slots[(size_t) s].sound, &k, &level);
        for (int i = 0; i < dials; ++i) set (params.getParameter (names::id (s, i)), k[(size_t) i]);
        auto* p = params.getParameter (names::id (s, levelDial)); set (p, p->convertTo0to1 (level));
        refresh (s);
    }
    startTimerHz (25);
    leveller->add (this);
}

DonkProcessor::~DonkProcessor()
{
    leveller->remove (this);
    stopTimer();
    for (auto* a : { &kit, &spare, &retired }) if (auto k = a->exchange (0); k != 0) lib.close (k);
}

bool DonkProcessor::isBusesLayoutSupported (const BusesLayout& l) const
{
    const auto fine = [] (const juce::AudioChannelSet& c) { return c == juce::AudioChannelSet::stereo() || c == juce::AudioChannelSet::mono(); };
    if (! l.inputBuses.isEmpty() || l.outputBuses.isEmpty() || ! fine (l.getMainOutputChannelSet())) return false;
    for (int i = 1; i < l.outputBuses.size(); ++i)
        if (! l.outputBuses[i].isDisabled() && ! fine (l.outputBuses[i])) return false;
    return true;
}

void DonkProcessor::prepareToPlay (double sampleRate, int block)
{
    scratch.assign ((size_t) juce::jmax (block, 64), 0.0f);
    for (int s = 0; s < engines; ++s) live[(size_t) s].level = juce::Decibels::decibelsToGain (dial (s, levelDial));
    if (! lib.ok()) return;
    if (kit.load() != 0 && juce::exactlyEqual (rate.load(), (float) sampleRate)) return;
    rate = (float) sampleRate;
    for (auto* a : { &kit, &spare, &retired }) if (auto k = a->exchange (0); k != 0) lib.close (k);
    kit = lib.open (rate);
    for (int s = 0; s < engines; ++s) refresh (s);
}

//==============================================================================
Knobs DonkProcessor::knobs (int slot) const
{
    Knobs k;
    for (size_t i = 0; i < dials; ++i) k[i] = values[(size_t) slot][i]->load();
    return k;
}

float DonkProcessor::dial (int slot, int i) const { return values[(size_t) slot][(size_t) i]->load(); }

void DonkProcessor::strike (int slot, float velocity, int shift)
{
    auto& l = live[(size_t) slot];
    // While the page is swapping this sound for another, play the one before.
    if (changing.load() == 0)
    {
        const juce::SpinLock::ScopedTryLockType held (lock);
        if (held.isLocked()) { l.slot = slots[(size_t) slot]; l.knobs = knobs (slot); }
    }
    const auto& s = l.slot.sound;
    if (lib.strike (kit.load(), (uint32_t) slot, s.kind, s.style, s.seed, s.note + (float) shift, s.muts.data(), s.mutCount, l.knobs.data(), dials, velocity, l.slot.gain) == 0)
        lost = true;
    struckVelocity[(size_t) slot] = velocity;
    struck.fetch_or (1u << slot);
}

void DonkProcessor::processBlock (juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi) DONK_REALTIME
{
    juce::ScopedNoDenormals noDenormals;
    buffer.clear();
    if (retired.load() == 0) if (const auto fresh = spare.exchange (0); fresh != 0) retired = kit.exchange (fresh);
    const auto k = kit.load();
    const int total = buffer.getNumSamples();
    if (k == 0 || total == 0 || scratch.empty()) return;
    if (hush.exchange (false)) lib.quiet (k);

    for (int s = 0; s < engines; ++s)
        if (const auto a = auditions[(size_t) s].load(); a != auditioned[(size_t) s]) { auditioned[(size_t) s] = a; strike (s, auditionVelocity[(size_t) s].load(), 0); }

    auto main = getBusBuffer (buffer, false, 0);
    const int solo = selected();
    const bool many = multi();

    const auto renderFrom = [&] (int from, int until)
    {
        while (from < until)
        {
            const int n = juce::jmin (until - from, (int) scratch.size());
            for (int s = 0; s < engines; ++s)
            {
                auto& l = live[(size_t) s];
                const auto target = juce::Decibels::decibelsToGain (dial (s, levelDial));
                // Levels glide over about 10 ms, whatever the block size.
                const auto next = l.level + (target - l.level) * juce::jmin (1.0f, (float) n / (rate * 0.01f));
                std::fill_n (scratch.begin(), n, 0.0f);
                const bool ringing = lib.render (k, (uint32_t) s, l.level, next, scratch.data(), (size_t) n) != 0;
                l.level = next;
                if (! ringing) continue;
                for (int c = 0; c < main.getNumChannels(); ++c) main.addFrom (c, from, scratch.data(), n);
                if (s + 1 < getBusCount (false) && getBus (false, s + 1)->isEnabled())
                {
                    auto own = getBusBuffer (buffer, false, s + 1);
                    for (int c = 0; c < own.getNumChannels(); ++c) own.copyFrom (c, from, scratch.data(), n);
                }
            }
            from += n;
        }
    };

    int done = 0;
    for (const auto m : midi)
    {
        const auto msg = m.getMessage();
        const int at = juce::jlimit (done, total, m.samplePosition);
        if (msg.isAllSoundOff()) { renderFrom (done, at); done = at; lib.quiet (k); continue; }
        if (! msg.isNoteOn()) continue;
        const int key = msg.getNoteNumber() - firstKey;
        if (many && ! juce::isPositiveAndBelow (key, engines)) continue;
        renderFrom (done, at); done = at;
        if (many) strike (key, msg.getFloatVelocity(), 0);
        else      strike (solo, msg.getFloatVelocity(), key);
    }
    renderFrom (done, total);
}

//==============================================================================
/// Reads one engine's current hit out of the page's JSON.
bool DonkProcessor::read (const juce::var& page, int slot, Sound& out, Knobs* k, float* level)
{
    const auto x = page["eng"][slot];
    const auto h = x["hist"][(int) x["cur"]];
    if (! h.isObject() || ! h["k"].isArray() || h["k"].size() != dials) return false;
    Sound s;
    s.kind = (uint32_t) juce::jlimit (0, 6, (int) h["kind"]);
    s.style = (uint32_t) juce::jlimit (0, 9, (int) h["style"]);
    s.seed = (uint32_t) juce::jmax (0, (int) h["seed"]);
    s.note = juce::jlimit (0.0f, 127.0f, (float) h["note"]);
    if (const auto* m = h["muts"].getArray())
        for (auto& v : *m) if (s.mutCount < Sound::maxMuts) s.muts[s.mutCount++] = (float) v;
    out = s;
    if (k) for (int i = 0; i < dials; ++i) (*k)[(size_t) i] = juce::jlimit (0.0f, 1.0f, (float) h["k"][i]);
    if (level && ! x["level"].isVoid()) *level = (float) x["level"];
    return true;
}

/// Works out how loud a hit is, so every roll plays at the same level. A drum peaks early, so its start is enough.
float DonkProcessor::gainFor (const Sound& s, const Knobs& k) const
{
    if (! lib.ok()) return 1.0f;
    juce::ScopedNoDenormals quick;   // dying tails are several times slower without this
    std::vector<float> b ((size_t) (rate * (s.kind == 4 ? 0.8f : 0.3f)));   // some gongs swell first
    const auto n = lib.hit (s.kind, s.style, s.seed, s.note, s.muts.data(), s.mutCount, k.data(), k.size(), rate, 1.0f, b.data(), b.size());
    float top = 0.0f;
    for (size_t i = 0; i < juce::jmin ((size_t) n, b.size()); ++i) top = juce::jmax (top, std::abs (b[i]));
    return top > 0.0001f ? 0.891f / top : 1.0f;
}

void DonkProcessor::refresh (int slot)
{
    Sound s; uint32_t version;
    { const juce::SpinLock::ScopedLockType l (lock); s = slots[(size_t) slot].sound; version = slots[(size_t) slot].version; }
    const auto k = knobs (slot);
    const auto g = gainFor (s, k);
    const juce::SpinLock::ScopedLockType l (lock);
    auto& now = slots[(size_t) slot];
    if (now.version == version) { now.gain = g; now.levelled = k; }   // else a new sound arrived meanwhile, with its own
}

bool DonkProcessor::isLevelled (int slot) const
{
    const auto k = knobs (slot);
    const juce::SpinLock::ScopedLockType l (lock);
    return slots[(size_t) slot].levelled == k;
}

void DonkProcessor::setSound (int slot, const Sound& s, float gain, const Knobs& k)
{
    const juce::SpinLock::ScopedLockType l (lock);
    auto& now = slots[(size_t) slot];
    now.sound = s; now.gain = gain; now.levelled = k; ++now.version;
}

bool DonkProcessor::relevel()
{
    if (changing.load() != 0) return false;
    for (int s = 0; s < engines; ++s) if (! isLevelled (s)) { refresh (s); return true; }
    return false;
}

void Leveller::run()
{
    while (! threadShouldExit())
    {
        {
            const std::lock_guard<std::mutex> l (lock);
            for (auto* d : all) d->relevel();
        }
        wait (40);
    }
}

void DonkProcessor::timerCallback()
{
    if (auto k = retired.exchange (0); k != 0) lib.close (k);
    // A trap inside the engine keeps its state, so it needs a fresh one. That should never happen.
    if (lost.exchange (false) && lib.ok() && spare.load() == 0) spare = lib.open (rate);
}

void DonkProcessor::set (juce::RangedAudioParameter* p, float v)
{
    if (p == nullptr || std::abs (p->getValue() - v) < 1.0e-6f) return;
    p->beginChangeGesture(); p->setValueNotifyingHost (v); p->endChangeGesture();
}

void DonkProcessor::setPage (const juce::String& newJson, int slot)
{
    { const juce::ScopedLock l (jsonLock); json = newJson; }
    if (juce::isPositiveAndBelow (slot, engines))
    {
        Sound s; Knobs k;
        if (read (juce::JSON::parse (newJson), slot, s, &k))
        {
            const auto g = gainFor (s, k);
            ++changing;
            setSound (slot, s, g, k);
            for (int i = 0; i < dials; ++i) set (params.getParameter (names::id (slot, i)), k[(size_t) i]);
            { const auto exact = knobs (slot); const juce::SpinLock::ScopedLockType l (lock); slots[(size_t) slot].levelled = exact; }
            --changing;
        }
    }
    updateHostDisplay (ChangeDetails().withNonParameterStateChanged (true));
}

void DonkProcessor::setDial (int slot, int i, float v)
{
    if (auto* p = params.getParameter (names::id (slot, i))) p->setValueNotifyingHost (i == levelDial ? p->convertTo0to1 (v) : juce::jlimit (0.0f, 1.0f, v));
}

void DonkProcessor::gesture (int slot, int i, bool begin)
{
    if (auto* p = params.getParameter (names::id (slot, i))) { if (begin) p->beginChangeGesture(); else p->endChangeGesture(); }
}

void DonkProcessor::setMulti (bool on)   { set (params.getParameter ("mode"), on ? 1.0f : 0.0f); }
void DonkProcessor::setSelected (int s)  { auto* p = params.getParameter ("engine"); set (p, p->convertTo0to1 ((float) s)); }

void DonkProcessor::audition (int slot, float velocity)
{
    if (! juce::isPositiveAndBelow (slot, engines)) return;
    if (! isLevelled (slot)) refresh (slot);
    auditionVelocity[(size_t) slot] = juce::jlimit (0.05f, 1.0f, velocity);
    ++auditions[(size_t) slot];
}

//==============================================================================
juce::File DonkProcessor::folder()
{
    return juce::File::getSpecialLocation (juce::File::userDocumentsDirectory).getChildFile ("Bloody Racket").getChildFile ("Donk");
}

bool DonkProcessor::write (int slot, const juce::File& file) const
{
    if (! lib.ok() || ! juce::isPositiveAndBelow (slot, engines)) return false;
    Sound s;
    { const juce::SpinLock::ScopedLockType l (lock); s = slots[(size_t) slot].sound; }
    juce::ScopedNoDenormals quick;
    const auto k = knobs (slot);
    const auto sr = juce::jlimit (22050.0f, 192000.0f, rate.load());
    juce::AudioBuffer<float> b (1, (int) (sr * 12.0f));
    const auto n = (int) lib.hit (s.kind, s.style, s.seed, s.note, s.muts.data(), s.mutCount, k.data(), k.size(), sr, 1.0f, b.getWritePointer (0), (size_t) b.getNumSamples());
    if (n <= 0) return false;
    if (const auto top = b.getMagnitude (0, n); top > 0.0001f) b.applyGain (0, n, 0.891f / top);

    file.getParentDirectory().createDirectory();
    file.deleteFile();
    std::unique_ptr<juce::OutputStream> stream = file.createOutputStream();
    if (stream == nullptr) return false;
    if (auto w = juce::WavAudioFormat().createWriterFor (stream, juce::AudioFormatWriterOptions{}.withSampleRate (sr).withNumChannels (1).withBitsPerSample (24)))
        return w->writeFromAudioSampleBuffer (b, 0, n);
    return false;
}

//==============================================================================
void DonkProcessor::getStateInformation (juce::MemoryBlock& block)
{
    auto x = params.copyState().createXml();
    x->setAttribute ("version", 2);
    x->createNewChildElement ("PAGE")->addTextElement (page());
    copyXmlToBinary (*x, block);
}

void DonkProcessor::setStateInformation (const void* data, int size)
{
    auto x = getXmlFromBinary (data, size);
    if (x == nullptr || ! x->hasTagName (params.state.getType())) return;
    auto* e = x->getChildByName ("PAGE");
    if (e == nullptr) return;   // saved by the first test build, before there were seven engines
    const auto saved = e->getAllSubText();
    x->removeChildElement (e, true);
    const auto page = juce::JSON::parse (saved);
    if (! page.isObject()) return;

    ++changing;
    { const juce::ScopedLock l (jsonLock); json = saved; }
    params.replaceState (juce::ValueTree::fromXml (*x));
    for (int s = 0; s < engines; ++s)
    {
        Sound sound;
        if (read (page, s, sound)) setSound (s, sound, 1.0f, {});
        refresh (s);
    }
    --changing;
    ++loads;
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new DonkProcessor(); }
