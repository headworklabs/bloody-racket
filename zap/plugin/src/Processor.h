#pragma once
#include <juce_audio_utils/juce_audio_utils.h>
#include "Dials.h"
#include "Engine.h"

// Lets Clang's realtime sanitizer stop on anything in processBlock that could block.
#if defined (__has_feature)
 #if __has_feature (realtime_sanitizer)
  #define ZAP_REALTIME [[clang::nonblocking]]
 #endif
#endif
#ifndef ZAP_REALTIME
 #define ZAP_REALTIME
#endif

/// Each engine has eight knobs, then Level, Gate and a Tail for each way of playing. The page counts them the same way.
constexpr int engines = 6, dials = 8, levelDial = 8, gateDial = 9, tailDial = 10, controls = 12, firstKey = 60;   // C3, as Live counts
using Knobs = std::array<float, dials>;

/// What a sound is, before the knobs. `muts` holds a seed and an amount for each mutation, oldest first.
struct Sound
{
    static constexpr int maxMuts = 256;
    uint32_t version = 4, engine = 0, type = 0, seed = 1;
    std::array<float, maxMuts> muts {};
    size_t mutCount = 0;
};

/// How loud a sound's parts are, at five pitches and four strengths. The engine reads between them. See engine.blood.
struct Loudness
{
    static constexpr int rows = 5, perRow = 4, size = rows * perRow * 4, home = 11;
    std::array<float, size> table;
    int done = 0;                                   // rows measured. Until then the others are copies of `home`
    Loudness() { table.fill (1.0f); }
};

namespace names
{
    /// Also the order of the keys in Multi.
    inline juce::String engine (int slot) { return engineNames[slot]; }
    inline juce::StringArray all() { return juce::StringArray (engineNames, engines); }
    inline juce::String control (int slot, int i) { return i < dials ? dialsOf[slot][i].name : i == levelDial ? "Level" : i == gateDial ? "Gate" : i == tailDial ? "Trigger Tail" : "Gate Tail"; }
    inline juce::String id (int slot, int i) { return (engine (slot) + "_" + control (slot, i)).toLowerCase().replaceCharacter (' ', '_'); }
}

class ZapProcessor;

/// Works out how loud sounds are after their knobs have moved, on one quiet thread shared by every Zap in the project.
/// Done on the message thread, ten automated Zaps would slow the whole DAW's window down.
class Leveller : private juce::Thread
{
public:
    Leveller() : juce::Thread ("Zap levels") { startThread (Priority::low); }
    ~Leveller() override { stopThread (4000); }
    void add (ZapProcessor* z)    { const std::lock_guard<std::mutex> l (lock); all.addIfNotAlreadyThere (z); }
    void remove (ZapProcessor* z) { const std::lock_guard<std::mutex> l (lock); all.removeFirstMatchingValue (z); }
private:
    void run() override;
    std::mutex lock;
    juce::Array<ZapProcessor*> all;
};

/// Plays the sound and keeps the project. The page in the editor owns everything else: rolling, mutating,
/// history and presets. It hands over its whole state as JSON, which is saved as it is.
class ZapProcessor : public juce::AudioProcessor, private juce::Timer
{
public:
    ZapProcessor();
    ~ZapProcessor() override;

    void prepareToPlay (double, int) override;
    void releaseResources() override {}
    void processBlock (juce::AudioBuffer<float>&, juce::MidiBuffer&) ZAP_REALTIME override;
    void reset() override { hush = true; }
    bool isBusesLayoutSupported (const BusesLayout&) const override;
    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }
    const juce::String getName() const override { return "Zap"; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return false; }
    double getTailLengthSeconds() const override { return 1.3; }
    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override { return {}; }
    void changeProgramName (int, const juce::String&) override {}
    void getStateInformation (juce::MemoryBlock&) override;
    void setStateInformation (const void*, int) override;

    // Everything below runs on the message thread.
    juce::String page() const { const juce::ScopedLock l (jsonLock); return json; }
    /// Remembers the page. With a slot, that engine's current sound becomes the one that plays.
    void setPage (const juce::String& newJson, int slot = -1);
    /// Knobs run from 0 to 1. The others are in their own units: dB, off or on, and ms.
    void setDial (int slot, int i, float value);
    void gesture (int slot, int i, bool begin);
    float dial (int slot, int i) const;
    void setMulti (bool);
    void setSelected (int);
    bool multi() const { return multiValue->load() > 0.5f; }
    int selected() const { return juce::jlimit (0, engines - 1, juce::roundToInt (selectedValue->load())); }
    void audition (int slot, float velocity);
    void letGo (int slot);
    /// Writes the sound as it is now, tail and all, peaking at -1 dB, at the project's sample rate.
    bool write (int slot, const juce::File&) const;

    static juce::File folder();
    static juce::File presetFile() { return folder().getChildFile ("Presets.json"); }

    EngineLib lib;
    juce::AudioProcessorValueTreeState params;
    /// Notes played and gated notes let go since the page last looked, one bit per engine, and how hard the last one was.
    std::atomic<uint32_t> struck { 0 }, ended { 0 };
    std::array<std::atomic<float>, engines> struckVelocity {};
    /// Goes up whenever a saved project is loaded, so an open window can catch up.
    std::atomic<int> loads { 0 };

private:
    friend class Leveller;
    /// `levelled` holds the knobs `loud` was worked out for. `version` goes up whenever either changes.
    struct Slot { Sound sound; Loudness loud; Knobs levelled {}; uint32_t version = 0; };
    /// `key` is the note holding a gated sound open, or one of the two below.
    struct Live { Slot slot; Knobs knobs {}; float level = 0.0f; int key = nobody; };
    static constexpr int nobody = -1, thePage = -2;

    static BusesProperties buses();
    void timerCallback() override;
    Knobs knobs (int slot) const;
    Loudness listen (const Sound&, const Knobs&) const;
    void refresh (int slot);
    /// Does one small piece of whatever still needs measuring. False when nothing does.
    bool relevel();
    bool isLevelled (int slot) const;
    void setSound (int slot, const Sound&, const Loudness&, const Knobs&);
    void strike (int slot, float velocity, int shift, int key);
    void release (int slot);
    static bool read (const juce::var& page, int slot, Sound&, Knobs* = nullptr);
    void set (juce::RangedAudioParameter*, float normalised);

    std::array<std::array<std::atomic<float>*, controls>, engines> values {};
    std::atomic<float>* multiValue {};
    std::atomic<float>* selectedValue {};

    juce::CriticalSection jsonLock;                 // some hosts save from a thread of their own
    juce::String json;
    mutable juce::SpinLock lock;
    std::array<Slot, engines> slots;
    std::array<Live, engines> live;                 // the audio thread's own copies
    std::atomic<int> changing { 0 };

    // Only the audio thread changes `rack` while it plays. A replacement waits in `spare`, and the old one comes
    // back in `retired` to be closed, so nothing is ever freed while it might be sounding.
    std::atomic<uint64_t> rack { 0 }, spare { 0 }, retired { 0 };
    std::atomic<bool> lost { false }, hush { false };
    /// Counts up for a press on the page and again when it is let go.
    std::array<std::atomic<int>, engines> presses {}, lifts {};
    std::array<std::atomic<float>, engines> pressVelocity {};
    std::array<int, engines> pressed {}, lifted {};
    std::vector<float> scratch;
    std::atomic<float> rate { 44100.0f };
    juce::SharedResourcePointer<Leveller> leveller;
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (ZapProcessor)
};
