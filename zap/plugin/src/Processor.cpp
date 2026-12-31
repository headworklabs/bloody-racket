#include "Processor.h"
#include "BinaryData.h"

//== What the DAW shows beside each control ====================================
static float realOf (const Dial& d, float x)
{
    const auto v = d.kind == 1 ? d.lo * std::pow (d.hi / d.lo, x) : d.lo + (d.hi - d.lo) * x;
    return d.kind == 2 ? std::floor (v + 0.5f) : v;
}

static float placeOf (const Dial& d, float v)
{
    v = juce::jlimit (d.lo, d.hi, v);
    return d.kind == 1 ? std::log (v / d.lo) / std::log (d.hi / d.lo) : (v - d.lo) / (d.hi - d.lo);
}

static juce::String sayTime (float ms) { return ms >= 1000.0f ? juce::String (ms / 1000.0f, 2) + " s" : ms < 0.5f ? juce::String ("Hard") : juce::String (juce::roundToInt (ms)) + " ms"; }

static juce::String sayDial (int slot, const Dial& d, float x)
{
    const auto v = realOf (d, x);
    const juce::String unit (d.unit);
    if (unit == "note")
    {
        // Some Types on the last three engines play an octave or two away from Tune, so there only the letter is certain.
        static const char* letters[] { "C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B" };
        const int n = juce::roundToInt (v);
        return letters[n % 12] + (slot < 3 ? juce::String (n / 12 - 2) : juce::String());
    }
    if (unit == "curve") return std::abs (v) < 0.06f ? juce::String ("Even") : (v > 0 ? "Early " : "Late ") + juce::String (juce::roundToInt (std::abs (v) * 100.0f));
    if (unit == "ms") return sayTime (v);
    if (unit.isEmpty() || d.kind == 2) return juce::String (juce::roundToInt (v)) + (unit.isEmpty() ? "" : " " + unit);
    if (unit == "%") return juce::String (juce::roundToInt (v)) + " %";
    return juce::String (v, 1) + " " + unit;
}

static juce::AudioProcessorValueTreeState::ParameterLayout layout()
{
    using namespace juce;
    AudioProcessorValueTreeState::ParameterLayout l;
    l.add (std::make_unique<AudioParameterChoice> (ParameterID { "mode", 1 }, "Mode", StringArray { "Single", "Multi" }, 0));
    l.add (std::make_unique<AudioParameterChoice> (ParameterID { "engine", 1 }, "Engine", names::all(), 0));
    for (int s = 0; s < engines; ++s)
    {
        const auto id = [s] (int i) { return ParameterID { names::id (s, i), 1 }; };
        const auto name = [s] (int i) { return names::engine (s) + " " + names::control (s, i); };
        auto group = std::make_unique<AudioProcessorParameterGroup> (names::engine (s).toLowerCase(), names::engine (s), " ");
        for (int i = 0; i < dials; ++i)
        {
            const auto& d = dialsOf[s][i];
            group->addChild (std::make_unique<AudioParameterFloat> (id (i), name (i), NormalisableRange<float> (0.0f, 1.0f), 0.5f, AudioParameterFloatAttributes()
                .withStringFromValueFunction ([s, &d] (float x, int) { return sayDial (s, d, x); })
                .withValueFromStringFunction ([&d] (const String& t) { return placeOf (d, t.getFloatValue()); })));
        }
        group->addChild (std::make_unique<AudioParameterFloat> (id (levelDial), name (levelDial), NormalisableRange<float> (-36.0f, 6.0f, 0.1f), 0.0f, AudioParameterFloatAttributes().withLabel ("dB")));
        group->addChild (std::make_unique<AudioParameterBool> (id (gateDial), name (gateDial), false));
        for (int i = tailDial; i < controls; ++i)
            // Short times get more of the travel, because that is where the ear can tell.
            group->addChild (std::make_unique<AudioParameterFloat> (id (i), name (i), NormalisableRange<float> (0.0f, 1000.0f, 0.0f, 0.5f), i == tailDial ? 0.0f : 120.0f, AudioParameterFloatAttributes()
                .withStringFromValueFunction ([] (float v, int) { return sayTime (v); }).withValueFromStringFunction ([] (const String& t) { return t.getFloatValue(); })));
        l.add (std::move (group));
    }
    return l;
}

juce::AudioProcessor::BusesProperties ZapProcessor::buses()
{
    // The main output always carries everything. The others are copies, for mixing engines on tracks of their own.
    auto b = BusesProperties().withOutput ("Zap", juce::AudioChannelSet::stereo(), true);
    for (int s = 0; s < engines; ++s) b = b.withOutput (names::engine (s) + " only", juce::AudioChannelSet::stereo(), false);
    return b;
}

ZapProcessor::ZapProcessor() : AudioProcessor (buses()), params (*this, nullptr, "zap", layout())
{
    for (int s = 0; s < engines; ++s)
        for (int i = 0; i < controls; ++i)
            values[(size_t) s][(size_t) i] = params.getRawParameterValue (names::id (s, i));
    multiValue = params.getRawParameterValue ("mode");
    selectedValue = params.getRawParameterValue ("engine");

    // The page and the plugin start from the same file, so a new Zap plays before its window has ever opened.
    json = juce::String::fromUTF8 (BinaryData::defaults_json, BinaryData::defaults_jsonSize);
    const auto page = juce::JSON::parse (json);
    for (int s = 0; s < engines; ++s)
    {
        Knobs k; k.fill (0.5f);
        read (page, s, slots[(size_t) s].sound, &k);
        for (int i = 0; i < dials; ++i) set (params.getParameter (names::id (s, i)), k[(size_t) i]);
        refresh (s);
    }
    startTimerHz (25);
    leveller->add (this);
}

ZapProcessor::~ZapProcessor()
{
    leveller->remove (this);
    stopTimer();
    for (auto* a : { &rack, &spare, &retired }) if (auto k = a->exchange (0); k != 0) lib.close (k);
}

bool ZapProcessor::isBusesLayoutSupported (const BusesLayout& l) const
{
    const auto fine = [] (const juce::AudioChannelSet& c) { return c == juce::AudioChannelSet::stereo() || c == juce::AudioChannelSet::mono(); };
    if (! l.inputBuses.isEmpty() || l.outputBuses.isEmpty() || ! fine (l.getMainOutputChannelSet())) return false;
    for (int i = 1; i < l.outputBuses.size(); ++i)
        if (! l.outputBuses[i].isDisabled() && ! fine (l.outputBuses[i])) return false;
    return true;
}

void ZapProcessor::prepareToPlay (double sampleRate, int block)
{
    scratch.assign ((size_t) juce::jmax (block, 64), 0.0f);
    for (int s = 0; s < engines; ++s) live[(size_t) s].level = juce::Decibels::decibelsToGain (dial (s, levelDial));
    if (! lib.ok()) return;
    if (rack.load() != 0 && juce::exactlyEqual (rate.load(), (float) sampleRate)) return;
    rate = (float) sampleRate;
    for (auto* a : { &rack, &spare, &retired }) if (auto k = a->exchange (0); k != 0) lib.close (k);
    rack = lib.open (rate);
    // The quiet thread may be halfway through measuring at the old rate. A new version makes it throw that away.
    { const juce::SpinLock::ScopedLockType l (lock); for (auto& s : slots) ++s.version; }
    for (int s = 0; s < engines; ++s) refresh (s);
}

//==============================================================================
Knobs ZapProcessor::knobs (int slot) const
{
    Knobs k;
    for (size_t i = 0; i < dials; ++i) k[i] = values[(size_t) slot][i]->load();
    return k;
}

float ZapProcessor::dial (int slot, int i) const { return values[(size_t) slot][(size_t) i]->load(); }

void ZapProcessor::strike (int slot, float velocity, int shift, int key)
{
    auto& l = live[(size_t) slot];
    // While the page is swapping this sound for another, play the one before.
    if (changing.load() == 0)
    {
        const juce::SpinLock::ScopedTryLockType held (lock);
        if (held.isLocked()) { l.slot = slots[(size_t) slot]; l.knobs = knobs (slot); }
    }
    const auto& s = l.slot.sound;
    const bool gate = dial (slot, gateDial) > 0.5f;
    if (lib.strike (rack.load(), (uint32_t) slot, s.version, s.engine, s.type, s.seed, (float) shift, s.muts.data(), s.mutCount, l.knobs.data(), dials, velocity,
                    dial (slot, gate ? tailDial + 1 : tailDial), gate ? 1u : 0u, l.slot.loud.table.data(), l.slot.loud.table.size()) == 0)
        lost = true;
    l.key = gate ? key : nobody;
    struckVelocity[(size_t) slot] = velocity;
    ended.fetch_and (~(1u << slot));
    struck.fetch_or (1u << slot);
}

void ZapProcessor::release (int slot)
{
    live[(size_t) slot].key = nobody;
    lib.release (rack.load(), (uint32_t) slot, dial (slot, tailDial + 1));
    ended.fetch_or (1u << slot);
}

void ZapProcessor::processBlock (juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi) ZAP_REALTIME
{
    juce::ScopedNoDenormals noDenormals;
    buffer.clear();
    if (retired.load() == 0) if (const auto fresh = spare.exchange (0); fresh != 0) retired = rack.exchange (fresh);
    const auto k = rack.load();
    const int total = buffer.getNumSamples();
    if (k == 0 || total == 0 || scratch.empty()) return;
    if (hush.exchange (false)) lib.quiet (k);

    for (int s = 0; s < engines; ++s)
    {
        const auto i = (size_t) s;
        if (const auto a = presses[i].load(); a != pressed[i]) { pressed[i] = a; strike (s, pressVelocity[i].load(), 0, thePage); }
        if (const auto a = lifts[i].load(); a != lifted[i]) { lifted[i] = a; if (live[i].key == thePage) release (s); }
    }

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
        if (msg.isNoteOff() || msg.isAllNotesOff())
        {
            // Only the key that started a gated sound can end it, so notes that overlap do not cut each other short.
            for (int s = 0; s < engines; ++s)
                if (const auto held = live[(size_t) s].key; held >= 0 && (msg.isAllNotesOff() || held == msg.getNoteNumber())) { renderFrom (done, at); done = at; release (s); }
            continue;
        }
        if (! msg.isNoteOn()) continue;
        const int note = msg.getNoteNumber(), key = note - firstKey;
        if (many && ! juce::isPositiveAndBelow (key, engines)) continue;
        renderFrom (done, at); done = at;
        if (many) strike (key, msg.getFloatVelocity(), 0, note);
        else      strike (solo, msg.getFloatVelocity(), key, note);
    }
    renderFrom (done, total);
}

//==============================================================================
bool ZapProcessor::read (const juce::var& page, int slot, Sound& out, Knobs* k)
{
    const auto x = page["eng"][slot];
    const auto h = x["hist"][(int) x["cur"]];
    if (! h.isObject()) return false;
    Sound s;
    s.version = (uint32_t) juce::jlimit (1, 4, (int) h["v"]);
    s.engine = (uint32_t) slot;
    s.type = (uint32_t) juce::jlimit (0, 4, (int) h["t"]);
    s.seed = (uint32_t) juce::jmax (0, (int) h["s"]);
    if (const auto* m = h["m"].getArray())
        for (auto& pair : *m) if (s.mutCount + 1 < Sound::maxMuts) { s.muts[s.mutCount++] = (float) pair[0]; s.muts[s.mutCount++] = (float) pair[1]; }
    out = s;
    if (k) for (int i = 0; i < dials; ++i) (*k)[(size_t) i] = juce::jlimit (0.0f, 1.0f, (float) h["k"][i]);
    return true;
}

/// Measures a sound as shown, at full strength. The quiet thread fills in the other keys and strengths afterwards.
Loudness ZapProcessor::listen (const Sound& s, const Knobs& k) const
{
    Loudness l;
    if (! lib.ok()) return l;
    juce::ScopedNoDenormals quick;
    lib.measure (s.version, s.engine, s.type, s.seed, s.muts.data(), s.mutCount, k.data(), k.size(), rate, Loudness::home, 1, l.table.data(), l.table.size());
    for (int i = 0; i < Loudness::size; ++i) l.table[(size_t) i] = l.table[(size_t) (Loudness::home * 4 + i % 4)];
    return l;
}

void ZapProcessor::refresh (int slot)
{
    Sound s; uint32_t version;
    { const juce::SpinLock::ScopedLockType l (lock); s = slots[(size_t) slot].sound; version = slots[(size_t) slot].version; }
    const auto k = knobs (slot);
    const auto loud = listen (s, k);
    const juce::SpinLock::ScopedLockType l (lock);
    auto& now = slots[(size_t) slot];
    if (now.version != version) return;            // a new sound arrived meanwhile, with its own
    now.loud = loud; now.levelled = k;
    ++now.version;                                 // and a copy still being worked on elsewhere is out of date
}

bool ZapProcessor::isLevelled (int slot) const
{
    const auto k = knobs (slot);
    const juce::SpinLock::ScopedLockType l (lock);
    return slots[(size_t) slot].levelled == k;
}

void ZapProcessor::setSound (int slot, const Sound& s, const Loudness& loud, const Knobs& k)
{
    const juce::SpinLock::ScopedLockType l (lock);
    auto& now = slots[(size_t) slot];
    now.sound = s; now.loud = loud; now.levelled = k; ++now.version;
}

bool ZapProcessor::relevel()
{
    if (changing.load() != 0 || ! lib.ok()) return false;
    for (int s = 0; s < engines; ++s) if (! isLevelled (s)) { refresh (s); return true; }
    for (int s = 0; s < engines; ++s)
    {
        Slot was;
        { const juce::SpinLock::ScopedLockType l (lock); if (slots[(size_t) s].loud.done >= Loudness::rows) continue; was = slots[(size_t) s]; }
        // Closest keys first.
        static constexpr int order[] { 2, 3, 1, 4, 0 };
        const int row = order[was.loud.done];
        {
            juce::ScopedNoDenormals quick;
            const auto& x = was.sound;
            lib.measure (x.version, x.engine, x.type, x.seed, x.muts.data(), x.mutCount, was.levelled.data(), dials, rate, (uint32_t) (row * Loudness::perRow), Loudness::perRow, was.loud.table.data(), was.loud.table.size());
        }
        ++was.loud.done;
        const juce::SpinLock::ScopedLockType l (lock);
        auto& now = slots[(size_t) s];
        if (now.version == was.version && now.levelled == was.levelled) now.loud = was.loud;
        return true;
    }
    return false;
}

void Leveller::run()
{
    while (! threadShouldExit())
    {
        bool busy = false;
        for (int i = 0; ! threadShouldExit(); ++i)
        {
            // Held for one Zap at a time, so that closing one never waits for the others.
            const std::lock_guard<std::mutex> l (lock);
            if (i >= all.size()) break;
            busy = all[i]->relevel() || busy;
        }
        wait (busy ? 5 : 40);
    }
}

void ZapProcessor::timerCallback()
{
    if (auto k = retired.exchange (0); k != 0) lib.close (k);
    // A trap inside the engine keeps its state, so it needs a fresh one. That should never happen.
    if (lost.exchange (false) && lib.ok() && spare.load() == 0) spare = lib.open (rate);
}

void ZapProcessor::set (juce::RangedAudioParameter* p, float v)
{
    if (p == nullptr || std::abs (p->getValue() - v) < 1.0e-6f) return;
    p->beginChangeGesture(); p->setValueNotifyingHost (v); p->endChangeGesture();
}

void ZapProcessor::setPage (const juce::String& newJson, int slot)
{
    { const juce::ScopedLock l (jsonLock); json = newJson; }
    if (juce::isPositiveAndBelow (slot, engines))
    {
        Sound s; Knobs k;
        if (read (juce::JSON::parse (newJson), slot, s, &k))
        {
            const auto loud = listen (s, k);
            ++changing;
            setSound (slot, s, loud, k);
            for (int i = 0; i < dials; ++i) set (params.getParameter (names::id (slot, i)), k[(size_t) i]);
            { const auto exact = knobs (slot); const juce::SpinLock::ScopedLockType l (lock); slots[(size_t) slot].levelled = exact; }
            --changing;
        }
    }
    updateHostDisplay (ChangeDetails().withNonParameterStateChanged (true));
}

void ZapProcessor::setDial (int slot, int i, float v)
{
    if (auto* p = params.getParameter (names::id (slot, i))) p->setValueNotifyingHost (juce::jlimit (0.0f, 1.0f, p->convertTo0to1 (v)));
}

void ZapProcessor::gesture (int slot, int i, bool begin)
{
    if (auto* p = params.getParameter (names::id (slot, i))) { if (begin) p->beginChangeGesture(); else p->endChangeGesture(); }
}

void ZapProcessor::setMulti (bool on)   { set (params.getParameter ("mode"), on ? 1.0f : 0.0f); }
void ZapProcessor::setSelected (int s)  { auto* p = params.getParameter ("engine"); set (p, p->convertTo0to1 ((float) s)); }

void ZapProcessor::audition (int slot, float velocity)
{
    if (! juce::isPositiveAndBelow (slot, engines)) return;
    if (! isLevelled (slot)) refresh (slot);
    pressVelocity[(size_t) slot] = juce::jlimit (0.05f, 1.0f, velocity);
    ++presses[(size_t) slot];
}

void ZapProcessor::letGo (int slot) { if (juce::isPositiveAndBelow (slot, engines)) ++lifts[(size_t) slot]; }

//==============================================================================
juce::File ZapProcessor::folder()
{
    return juce::File::getSpecialLocation (juce::File::userDocumentsDirectory).getChildFile ("Bloody Racket").getChildFile ("Zap");
}

bool ZapProcessor::write (int slot, const juce::File& file) const
{
    if (! lib.ok() || ! juce::isPositiveAndBelow (slot, engines)) return false;
    Sound s;
    { const juce::SpinLock::ScopedLockType l (lock); s = slots[(size_t) slot].sound; }
    juce::ScopedNoDenormals quick;
    const auto k = knobs (slot);
    const auto sr = juce::jlimit (22050.0f, 192000.0f, rate.load());
    const bool gate = dial (slot, gateDial) > 0.5f;
    juce::AudioBuffer<float> b (1, (int) (sr * 2.0f));
    const auto n = (int) lib.hit (s.version, s.engine, s.type, s.seed, 0.0f, s.muts.data(), s.mutCount, k.data(), k.size(), sr, 1.0f, dial (slot, gate ? tailDial + 1 : tailDial), gate ? 1u : 0u, b.getWritePointer (0), (size_t) b.getNumSamples());
    if (n <= 0) return false;

    file.getParentDirectory().createDirectory();
    file.deleteFile();
    std::unique_ptr<juce::OutputStream> stream = file.createOutputStream();
    if (stream == nullptr) return false;
    if (auto w = juce::WavAudioFormat().createWriterFor (stream, juce::AudioFormatWriterOptions{}.withSampleRate (sr).withNumChannels (1).withBitsPerSample (24)))
        return w->writeFromAudioSampleBuffer (b, 0, n);
    return false;
}

//==============================================================================
void ZapProcessor::getStateInformation (juce::MemoryBlock& block)
{
    auto x = params.copyState().createXml();
    x->setAttribute ("version", 1);
    x->createNewChildElement ("PAGE")->addTextElement (page());
    copyXmlToBinary (*x, block);
}

void ZapProcessor::setStateInformation (const void* data, int size)
{
    auto x = getXmlFromBinary (data, size);
    if (x == nullptr || ! x->hasTagName (params.state.getType())) return;
    auto* e = x->getChildByName ("PAGE");
    if (e == nullptr) return;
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
        if (read (page, s, sound)) setSound (s, sound, {}, {});
        refresh (s);
    }
    --changing;
    ++loads;
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new ZapProcessor(); }
