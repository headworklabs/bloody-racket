#pragma once
#include <juce_audio_utils/juce_audio_utils.h>
#include "Engine.h"

/// Which hit this is. The eight knobs live in host parameters beside it.
struct Sound
{
    uint32_t kind = 3, style = 5, seed = 117, mutSeed = 0;
    float mutAmt = 0.0f;
    bool operator== (const Sound& o) const { return kind == o.kind && style == o.style && seed == o.seed && mutSeed == o.mutSeed && mutAmt == o.mutAmt; }
};
using Knobs = std::array<float, 8>;

namespace names
{
    inline const juce::StringArray knobs { "Tune", "Drop", "Speed", "Clang", "Bite", "Ring", "Dirt", "Decay" };
    inline const juce::StringArray types { "Kick", "Snare", "Hat", "Metal", "Perc", "Tom", "Donk" };
    /// Engine numbers for `types`.
    inline constexpr uint32_t kindOf[7] { 6, 3, 5, 4, 2, 1, 0 };
    inline constexpr float noteOf[7] { 41, 41, 53, 53, 53, 53, 29 };
    inline constexpr uint32_t freeRoll = 9;

    /// One entry in the style menu. `sub` picks a hat style or a kind of tonal snare: -1 any, -2 the three James kept.
    struct Style { const char* name; uint32_t style; int sub; };
    const std::vector<Style>& styles (uint32_t kind);
}

class DonkProcessor : public juce::AudioProcessor, private juce::Timer
{
public:
    DonkProcessor();
    ~DonkProcessor() override;

    void prepareToPlay (double, int) override;
    void releaseResources() override {}
    void processBlock (juce::AudioBuffer<float>&, juce::MidiBuffer&) override;
    bool isBusesLayoutSupported (const BusesLayout& l) const override
    {
        return l.getMainOutputChannelSet() == juce::AudioChannelSet::stereo() || l.getMainOutputChannelSet() == juce::AudioChannelSet::mono();
    }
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
    void roll();
    void mutate();
    void undo();
    void asRolled();
    void chooseType (int typeIndex);
    void chooseStyle (int menuIndex);
    void audition() { auditions.fetch_add (1); }
    void remember();

    Sound sound() const { const juce::SpinLock::ScopedLockType l (lock); return current; }
    Knobs knobs() const;
    Knobs natural (const Sound&) const;
    /// What to print beside each knob, and where the lowest resonance is.
    std::array<float, 17> readout() const;
    int typeIndex() const;
    int menuIndex() const { return menu; }
    juce::String title() const;
    float noteFor (uint32_t kind) const;
    /// The hit as it sounds now, peaking at -1 dB, at 44.1 kHz.
    std::vector<float> bounce() const;

    EngineLib lib;
    juce::AudioProcessorValueTreeState params;
    std::array<std::atomic<bool>, 8> locks {};
    std::vector<float> wave;     ///< the last bounce, for drawing
    std::atomic<int> waveVersion { 0 };

private:
    void timerCallback() override;
    void refresh();
    void set (const Sound&, const Knobs&);
    void hold (const Sound&, const Knobs& from, const Knobs& to);
    uint32_t seedFor (uint32_t kind, const names::Style&);
    void strike (float velocity, int midiNote);

    std::array<std::atomic<float>*, 8> values {};
    std::atomic<float>* volume {};
    std::atomic<float>* amount {};

    mutable juce::SpinLock lock;
    Sound current, playing;
    int menu = 1;

    std::atomic<uint64_t> engine { 0 };
    std::atomic<bool> lost { false };
    std::atomic<int> auditions { 0 };
    int auditioned = 0;
    std::atomic<float> level { 1.0f };
    float rate = 44100.0f;

    Sound shownSound;
    Knobs shownKnobs {};
    struct Past { Sound sound; Knobs knobs; int menu; };
    std::vector<Past> past;
    juce::Random random;
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (DonkProcessor)
};
