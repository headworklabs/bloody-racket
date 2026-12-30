#include "Processor.h"

const std::vector<names::Style>& names::styles (uint32_t kind)
{
    static const std::vector<Style> all[7] {
        { { "Any", 9, -1 }, { "Bounce", 0, -1 }, { "Hollow", 1, -1 }, { "Rubber", 2, -1 }, { "Metallic", 3, -1 }, { "Dirty", 4, -1 } },
        { { "Any", 9, -1 }, { "Simmons", 0, -1 }, { "Deep", 1, -1 }, { "Ring-mod", 2, -1 }, { "Noisy", 3, -1 }, { "Tuned pair", 4, -1 } },
        { { "Any", 9, -1 }, { "Block", 0, -1 }, { "Ping", 1, -1 }, { "Zap", 2, -1 }, { "Ring-mod", 3, -1 }, { "Crushed", 4, -1 }, { "Pluck", 5, -1 } },
        { { "Any", 9, -1 }, { "Tonal: top three", 5, -2 }, { "Tonal: pitched-up", 5, 0 }, { "Tonal: rim", 5, 1 }, { "Tonal: resonator", 5, 3 },
          { "Tonal: knock", 5, 4 }, { "Tonal: two-tone", 5, 5 }, { "Tonal: EQ clap", 5, 2 }, { "Rim", 1, -1 }, { "Clap", 2, -1 }, { "Noisy", 3, -1 }, { "Two-tone", 4, -1 } },
        { { "Any", 9, -1 }, { "Trash crash", 0, -1 }, { "Gong", 1, -1 }, { "Ride", 2, -1 }, { "Cowbell", 3, -1 }, { "Shimmer", 4, -1 } },
        { { "Any", 9, -1 }, { "Crisp", 9, 0 }, { "Resonant", 9, 1 }, { "Tonal", 9, 2 }, { "Aliased", 9, 3 }, { "Phased", 9, 4 }, { "Glitch", 9, 5 } },
        { { "Any", 9, -1 }, { "Sub", 0, -1 }, { "Punch", 1, -1 }, { "Electro", 2, -1 }, { "Hard", 3, -1 }, { "Broken", 4, -1 } } };
    return all[juce::jmin (kind, 6u)];
}

static juce::AudioProcessorValueTreeState::ParameterLayout layout()
{
    juce::AudioProcessorValueTreeState::ParameterLayout l;
    for (auto& n : names::knobs)
        l.add (std::make_unique<juce::AudioParameterFloat> (juce::ParameterID { n.toLowerCase(), 1 }, n, 0.0f, 1.0f, 0.5f));
    l.add (std::make_unique<juce::AudioParameterFloat> (juce::ParameterID { "volume", 1 }, "Volume", juce::NormalisableRange<float> (-36.0f, 6.0f, 0.1f), -6.0f, juce::AudioParameterFloatAttributes().withLabel ("dB")));
    l.add (std::make_unique<juce::AudioParameterFloat> (juce::ParameterID { "amount", 1 }, "Mutate amount", juce::NormalisableRange<float> (0.05f, 1.0f, 0.01f), 0.6f, juce::AudioParameterFloatAttributes().withAutomatable (false)));
    return l;
}

DonkProcessor::DonkProcessor()
    : AudioProcessor (BusesProperties().withOutput ("Out", juce::AudioChannelSet::stereo(), true)),
      params (*this, nullptr, "donk", layout())
{
    for (size_t i = 0; i < 8; ++i) values[i] = params.getRawParameterValue (names::knobs[(int) i].toLowerCase());
    volume = params.getRawParameterValue ("volume");
    amount = params.getRawParameterValue ("amount");
    locks[0] = true;   // rolling never knocks you out of key
    if (lib.ok())
    {
        set (current, natural (current));
        refresh();
    }
    startTimerHz (20);
}

DonkProcessor::~DonkProcessor()
{
    stopTimer();
    if (auto e = engine.exchange (0); e != 0) lib.close (e);
}

void DonkProcessor::prepareToPlay (double sampleRate, int)
{
    if (! lib.ok()) return;
    rate = (float) sampleRate;
    if (auto e = engine.exchange (0); e != 0) lib.close (e);
    engine = lib.open (rate);
    refresh();
}

Knobs DonkProcessor::knobs() const
{
    Knobs k;
    for (size_t i = 0; i < 8; ++i) k[i] = values[i]->load();
    return k;
}

float DonkProcessor::noteFor (uint32_t kind) const { return names::noteOf[juce::jmin (kind, 6u)]; }

Knobs DonkProcessor::natural (const Sound& s) const
{
    Knobs k; k.fill (0.5f);
    std::array<float, 17> out {};
    if (lib.ok() && lib.knobs (s.kind, s.style, s.seed, noteFor (s.kind), s.mutSeed, s.mutAmt, nullptr, 0, nullptr, 0, out.data(), out.size()) != 0)
        std::copy_n (out.begin(), 8, k.begin());
    return k;
}

std::array<float, 17> DonkProcessor::readout() const
{
    std::array<float, 17> out {};
    const auto s = sound(); const auto k = knobs();
    if (lib.ok()) lib.knobs (s.kind, s.style, s.seed, noteFor (s.kind), s.mutSeed, s.mutAmt, k.data(), k.size(), nullptr, 0, out.data(), out.size());
    return out;
}

//==============================================================================
void DonkProcessor::strike (float velocity, int midiNote)
{
    // If the message thread is swapping the sound this instant, play the one before.
    { const juce::SpinLock::ScopedTryLockType l (lock); if (l.isLocked()) playing = current; }
    const auto k = knobs();
    const auto note = noteFor (playing.kind) + (float) (midiNote - 60);
    if (lib.strike (engine.load(), playing.kind, playing.style, playing.seed, note, playing.mutSeed, playing.mutAmt, k.data(), k.size(), velocity) == 0)
        lost = true;
}

void DonkProcessor::processBlock (juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi)
{
    juce::ScopedNoDenormals noDenormals;
    buffer.clear();
    const auto e = engine.load();
    if (e == 0 || buffer.getNumChannels() == 0) return;

    if (const auto a = auditions.load(); a != auditioned) { auditioned = a; strike (1.0f, 60); }

    auto* out = buffer.getWritePointer (0);
    const auto gain = level.load() * juce::Decibels::decibelsToGain (volume->load());
    int done = 0;
    const auto renderTo = [&] (int until) { if (until > done) { lib.render (e, gain, out + done, (size_t) (until - done)); done = until; } };

    for (const auto m : midi)
    {
        const auto msg = m.getMessage();
        if (! msg.isNoteOn()) continue;
        renderTo (juce::jlimit (0, buffer.getNumSamples(), m.samplePosition));
        strike (msg.getFloatVelocity(), msg.getNoteNumber());
    }
    renderTo (buffer.getNumSamples());
    for (int c = 1; c < buffer.getNumChannels(); ++c) buffer.copyFrom (c, 0, buffer, 0, 0, buffer.getNumSamples());
}

//==============================================================================
std::vector<float> DonkProcessor::bounce() const
{
    std::vector<float> b (44100 * 9);
    const auto s = sound(); const auto k = knobs();
    const auto n = lib.ok() ? lib.hit (s.kind, s.style, s.seed, noteFor (s.kind), s.mutSeed, s.mutAmt, k.data(), k.size(), 44100.0f, 1.0f, b.data(), b.size()) : 0u;
    b.resize (n);
    return b;
}

/// Works out how loud this hit is, so every roll plays at the same level.
void DonkProcessor::refresh()
{
    if (! lib.ok()) return;
    shownSound = sound(); shownKnobs = knobs();
    auto b = bounce();
    float top = 0.0f;
    for (auto x : b) top = juce::jmax (top, std::abs (x));
    const auto g = top > 0.0001f ? 0.891f / top : 1.0f;
    level = g;
    for (auto& x : b) x *= g;
    wave = std::move (b);
    ++waveVersion;
}

void DonkProcessor::timerCallback()
{
    if (lost.exchange (false) && lib.ok())
    {
        // A trap inside the engine keeps its state; start a fresh one.
        if (auto e = engine.exchange (0); e != 0) lib.close (e);
        engine = lib.open (rate);
    }
    if (! (sound() == shownSound) || knobs() != shownKnobs) refresh();
}

void DonkProcessor::set (const Sound& s, const Knobs& k)
{
    { const juce::SpinLock::ScopedLockType l (lock); current = s; }
    for (int i = 0; i < 8; ++i)
        if (auto* p = params.getParameter (names::knobs[i].toLowerCase()))
            if (std::abs (p->getValue() - k[(size_t) i]) > 1.0e-6f)
                { p->beginChangeGesture(); p->setValueNotifyingHost (k[(size_t) i]); p->endChangeGesture(); }
}

void DonkProcessor::remember()
{
    past.push_back ({ sound(), knobs(), menu });
    if (past.size() > 60) past.erase (past.begin());
}

void DonkProcessor::undo()
{
    if (past.empty()) return;
    const auto p = past.back(); past.pop_back();
    menu = p.menu;
    set (p.sound, p.knobs);
    audition();
}

/// A locked knob keeps its place whichever button made the new sound.
void DonkProcessor::hold (const Sound& s, const Knobs& from, const Knobs& to)
{
    Knobs k;
    for (size_t i = 0; i < 8; ++i) k[i] = locks[i] ? from[i] : juce::jlimit (0.0f, 1.0f, to[i]);
    set (s, k);
    audition();
}

uint32_t DonkProcessor::seedFor (uint32_t kind, const names::Style& st)
{
    for (int i = 0; i < 400; ++i)
    {
        const auto seed = (uint32_t) (1 + random.nextInt (99999));
        if (st.sub == -1) return seed;
        const auto got = (int) (kind == 5 ? lib.hatStyle (seed) : lib.tonalKind (seed));
        if (got == st.sub || (st.sub == -2 && (got == 0 || got == 1 || got == 3))) return seed;
    }
    return 1;
}

void DonkProcessor::roll()
{
    if (! lib.ok()) return;
    remember();
    auto s = sound();
    const auto& all = names::styles (s.kind);
    const auto& st = all[(size_t) juce::jlimit (0, (int) all.size() - 1, menu)];
    s.style = (s.kind == 6 && st.style == names::freeRoll) ? (uint32_t) random.nextInt (5) : st.style;
    s.seed = seedFor (s.kind, st);
    s.mutSeed = 0; s.mutAmt = 0.0f;
    hold (s, knobs(), natural (s));
}

void DonkProcessor::mutate()
{
    if (! lib.ok()) return;
    remember();
    const auto from = knobs();
    auto s = sound();
    const auto was = natural (s);
    s.mutSeed = (uint32_t) (1 + random.nextInt (99999)); s.mutAmt = amount->load();
    // Hand-set knobs stay the centre that mutations move around.
    auto to = natural (s);
    for (size_t i = 0; i < 8; ++i) to[i] += from[i] - was[i];
    hold (s, from, to);
}

void DonkProcessor::asRolled() { remember(); const auto s = sound(); hold (s, knobs(), natural (s)); }

int DonkProcessor::typeIndex() const
{
    const auto k = sound().kind;
    for (int i = 0; i < 7; ++i) if (names::kindOf[i] == k) return i;
    return 0;
}

void DonkProcessor::chooseType (int i)
{
    if (i == typeIndex()) { audition(); return; }
    remember();
    Sound s; s.kind = names::kindOf[juce::jlimit (0, 6, i)];
    menu = s.kind == 3 ? 1 : 0;
    const auto& st = names::styles (s.kind)[(size_t) menu];
    s.style = s.kind == 6 ? 1u : st.style;
    s.seed = seedFor (s.kind, st);
    set (s, natural (s));
    audition();
}

void DonkProcessor::chooseStyle (int i) { menu = i; roll(); }

juce::String DonkProcessor::title() const
{
    const auto s = sound();
    return names::types[typeIndex()] + " " + juce::String (s.seed) + (s.mutAmt > 0 ? "." + juce::String (s.mutSeed % 1000) : juce::String());
}

//==============================================================================
void DonkProcessor::getStateInformation (juce::MemoryBlock& block)
{
    auto x = params.copyState().createXml();
    const auto s = sound();
    auto* e = x->createNewChildElement ("SOUND");
    e->setAttribute ("version", 1);
    e->setAttribute ("kind", (int) s.kind); e->setAttribute ("style", (int) s.style); e->setAttribute ("seed", (int) s.seed);
    e->setAttribute ("mutSeed", (int) s.mutSeed); e->setAttribute ("mutAmt", (double) s.mutAmt); e->setAttribute ("menu", menu);
    juce::String l; for (auto& k : locks) l << (k ? "1" : "0");
    e->setAttribute ("locks", l);
    copyXmlToBinary (*x, block);
}

void DonkProcessor::setStateInformation (const void* data, int size)
{
    auto x = getXmlFromBinary (data, size);
    if (x == nullptr || ! x->hasTagName (params.state.getType())) return;
    if (auto* e = x->getChildByName ("SOUND"))
    {
        Sound s;
        s.kind = (uint32_t) juce::jlimit (0, 6, e->getIntAttribute ("kind", 3)); s.style = (uint32_t) juce::jmax (0, e->getIntAttribute ("style", 5));
        s.seed = (uint32_t) e->getIntAttribute ("seed", 117); s.mutSeed = (uint32_t) e->getIntAttribute ("mutSeed"); s.mutAmt = (float) e->getDoubleAttribute ("mutAmt");
        { const juce::SpinLock::ScopedLockType l (lock); current = s; }
        menu = juce::jlimit (0, (int) names::styles (s.kind).size() - 1, e->getIntAttribute ("menu"));
        const auto l = e->getStringAttribute ("locks", "10000000");
        for (int i = 0; i < 8; ++i) locks[(size_t) i] = l[i] == '1';
        x->removeChildElement (e, true);
    }
    params.replaceState (juce::ValueTree::fromXml (*x));
    refresh();
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new DonkProcessor(); }
