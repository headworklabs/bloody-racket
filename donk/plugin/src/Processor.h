#pragma once
#include <juce_audio_utils/juce_audio_utils.h>
#include "Engine.h"

// Lets Clang's realtime sanitizer stop on anything in processBlock that could block.
#if defined (__has_feature)
 #if __has_feature (realtime_sanitizer)
  #define DONK_REALTIME [[clang::nonblocking]]
 #endif
#endif
#ifndef DONK_REALTIME
 #define DONK_REALTIME
#endif

constexpr int engines = 7, dials = 8, levelDial = 8, firstKey = 60;   // C3, as Live counts
using Knobs = std::array<float, dials>;

/// What a hit is, before the knobs. `muts` holds a seed and an amount for each mutation, oldest first.
struct Sound
{
    static constexpr int maxMuts = 256;
    uint32_t kind = 0, style = 0, seed = 1;
    float note = 53.0f;
    std::array<float, maxMuts> muts {};
    size_t mutCount = 0;
};

namespace names
{
    /// Low to high, which is also the order of the keys in Multi.
    inline const juce::StringArray engine { "Kick", "Tom", "Donk", "Snare", "Perc", "Metal", "Hat" };
    inline const juce::StringArray dial { "Tune", "Drop", "Speed", "Clang", "Bite", "Ring", "Dirt", "Decay", "Level" };
    inline juce::String id (int slot, int i) { return engine[slot].toLowerCase() + "_" + dial[i].toLowerCase(); }
}

class DonkProcessor;

/// Works out how loud hits are after automation has moved their knobs, on one quiet thread shared by every Donk in
/// the project. Done on the message thread, ten automated Donks would slow the whole DAW's window down.
class Leveller : private juce::Thread
{
public:
    Leveller() : juce::Thread ("Donk levels") { startThread (Priority::low); }
    ~Leveller() override { stopThread (4000); }
    void add (DonkProcessor* d)    { const std::lock_guard<std::mutex> l (lock); all.addIfNotAlreadyThere (d); }
    void remove (DonkProcessor* d) { const std::lock_guard<std::mutex> l (lock); all.removeFirstMatchingValue (d); }
private:
    void run() override;
    std::mutex lock;
    juce::Array<DonkProcessor*> all;
};

/// Plays the sound and keeps the project. The page in the editor owns everything else: rolling, mutating,
/// history and presets. It hands over its whole state as JSON, which is saved as it is.
class DonkProcessor : public juce::AudioProcessor, private juce::Timer
{
public:
    DonkProcessor();
    ~DonkProcessor() override;

    void prepareToPlay (double, int) override;
    void releaseResources() override {}
    void processBlock (juce::AudioBuffer<float>&, juce::MidiBuffer&) DONK_REALTIME override;
    void reset() override { hush = true; }
    bool isBusesLayoutSupported (const BusesLayout&) const override;
    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }
    const juce::String getName() const override { return "Donk"; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return false; }
    double getTailLengthSeconds() const override { return 3.0; }
    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override { return {}; }
    void changeProgramName (int, const juce::String&) override {}
    void getStateInformation (juce::MemoryBlock&) override;
    void setStateInformation (const void*, int) override;

    // Everything below runs on the message thread.
    juce::String page() const { const juce::ScopedLock l (jsonLock); return json; }
    /// Remembers the page. With a slot, that engine's current hit becomes the one that plays.
    void setPage (const juce::String& newJson, int slot = -1);
    void setDial (int slot, int i, float value);
    void gesture (int slot, int i, bool begin);
    float dial (int slot, int i) const;
    void setMulti (bool);
    void setSelected (int);
    bool multi() const { return multiValue->load() > 0.5f; }
    int selected() const { return juce::jlimit (0, engines - 1, juce::roundToInt (selectedValue->load())); }
    void audition (int slot, float velocity);
    /// Writes the hit as it sounds now, peaking at -1 dB, at the project's sample rate.
    bool write (int slot, const juce::File&) const;

    static juce::File folder();
    static juce::File presetFile() { return folder().getChildFile ("Presets.json"); }

    EngineLib lib;
    juce::AudioProcessorValueTreeState params;
    /// Hits played since the page last looked, one bit per engine, and how hard the last one was.
    std::atomic<uint32_t> struck { 0 };
    std::array<std::atomic<float>, engines> struckVelocity {};
    /// Goes up whenever a saved project is loaded, so an open window can catch up.
    std::atomic<int> loads { 0 };

private:
    friend class Leveller;
    /// `levelled` holds the knobs `gain` was worked out for. `version` goes up whenever the sound changes.
    struct Slot { Sound sound; float gain = 1.0f; Knobs levelled {}; uint32_t version = 0; };
    struct Live { Slot slot; Knobs knobs {}; float level = 0.0f; };

    static BusesProperties buses();
    void timerCallback() override;
    Knobs knobs (int slot) const;
    float gainFor (const Sound&, const Knobs&) const;
    void refresh (int slot);
    /// Brings one engine up to date, if any needs it.
    bool relevel();
    bool isLevelled (int slot) const;
    void setSound (int slot, const Sound&, float gain, const Knobs&);
    void strike (int slot, float velocity, int shift);
    static bool read (const juce::var& page, int slot, Sound&, Knobs* = nullptr, float* level = nullptr);
    void set (juce::RangedAudioParameter*, float normalised);

    std::array<std::array<std::atomic<float>*, dials + 1>, engines> values {};
    std::atomic<float>* multiValue {};
    std::atomic<float>* selectedValue {};

    juce::CriticalSection jsonLock;                 // some hosts save from a thread of their own
    juce::String json;
    mutable juce::SpinLock lock;
    std::array<Slot, engines> slots;
    std::array<Live, engines> live;                 // the audio thread's own copies
    std::atomic<int> changing { 0 };

    // Only the audio thread changes `kit` while it plays. A replacement waits in `spare`, and the old one comes
    // back in `retired` to be closed, so nothing is ever freed while it might be sounding.
    std::atomic<uint64_t> kit { 0 }, spare { 0 }, retired { 0 };
    std::atomic<bool> lost { false }, hush { false };
    std::array<std::atomic<int>, engines> auditions {};
    std::array<std::atomic<float>, engines> auditionVelocity {};
    std::array<int, engines> auditioned {};
    std::vector<float> scratch;
    std::atomic<float> rate { 44100.0f };
    juce::SharedResourcePointer<Leveller> leveller;
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (DonkProcessor)
};
