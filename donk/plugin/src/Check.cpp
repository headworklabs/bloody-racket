// donk_check PLUGIN.vst3 [OUT_DIR]: opens the built plugin as a host would and proves it makes sound.
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_audio_formats/juce_audio_formats.h>
#include <juce_audio_utils/juce_audio_utils.h>
#include <iostream>

static int fails = 0;
static void expect (bool ok, const juce::String& what) { std::cout << (ok ? "ok    " : "FAIL  ") << what << std::endl; if (! ok) ++fails; }

static juce::AudioBuffer<float> play (juce::AudioPluginInstance& p, double rate, int block, std::vector<std::tuple<double, int, float>> notes, double seconds)
{
    const int total = (int) (seconds * rate);
    juce::AudioBuffer<float> all (2, total), b (2, block);
    all.clear();
    for (int at = 0; at < total; at += block)
    {
        juce::MidiBuffer m;
        for (auto [t, note, vel] : notes) { const int s = (int) (t * rate); if (s >= at && s < at + block) m.addEvent (juce::MidiMessage::noteOn (1, note, vel), s - at); }
        b.clear(); p.processBlock (b, m);
        for (int c = 0; c < 2; ++c) all.copyFrom (c, at, b, c, 0, juce::jmin (block, total - at));
    }
    return all;
}

int main (int argc, char** argv)
{
    juce::ScopedJuceInitialiser_GUI gui;
    if (argc < 2) { std::cout << "donk_check PLUGIN.vst3 [OUT_DIR]\n"; return 2; }
    const auto cwd = juce::File::getCurrentWorkingDirectory();
    juce::VST3PluginFormat format;
    juce::OwnedArray<juce::PluginDescription> found;
    format.findAllTypesForFile (found, cwd.getChildFile (argv[1]).getFullPathName());
    expect (found.size() == 1, "the plugin is found");
    if (found.isEmpty()) return 1;
    std::cout << "      " << found[0]->name << " by " << found[0]->manufacturerName << ", " << found[0]->version << std::endl;
    expect (found[0]->isInstrument, "it is an instrument");

    juce::String error;
    auto p = format.createInstanceFromDescription (*found[0], 44100.0, 512, error);
    expect (p != nullptr, "it opens " + error);
    if (p == nullptr) return 1;

    for (auto rate : { 44100.0, 48000.0, 96000.0 })
        for (auto block : { 32, 441, 1024 })
        {
            p->releaseResources(); p->setPlayConfigDetails (0, 2, rate, block); p->prepareToPlay (rate, block);
            const auto a = play (*p, rate, block, { { 0.1, 60, 1.0f } }, 1.0);
            const int hit = (int) (0.1 * rate);
            const auto before = a.getMagnitude (0, hit), after = a.getMagnitude (hit, a.getNumSamples() - hit);
            expect (before == 0.0f && after > 0.2f && after < 1.0f, "plays at " + juce::String (rate) + " Hz in blocks of " + juce::String (block) + ", peak " + juce::String (after, 3));
        }

    p->releaseResources(); p->setPlayConfigDetails (0, 2, 44100.0, 512); p->prepareToPlay (44100.0, 512);
    const auto loud = play (*p, 44100.0, 512, { { 0.0, 60, 1.0f } }, 0.5).getMagnitude (0, 22050);
    const auto soft = play (*p, 44100.0, 512, { { 0.0, 60, 0.4f } }, 0.5).getMagnitude (0, 22050);
    expect (soft < loud * 0.5f && soft > 0.0f, "velocity works");

    juce::MemoryBlock state;
    p->getStateInformation (state);
    play (*p, 44100.0, 512, {}, 3.0);
    const auto first = play (*p, 44100.0, 512, { { 0.0, 60, 1.0f } }, 0.5);
    for (auto* x : p->getParameters()) if (x->getName (20) == "Decay") x->setValue (0.9f);
    juce::MessageManager::getInstance()->runDispatchLoopUntil (300);
    const auto changed = play (*p, 44100.0, 512, { { 0.0, 60, 1.0f } }, 0.5);
    expect (changed.getRMSLevel (0, 8000, 8000) > first.getRMSLevel (0, 8000, 8000) * 1.5f, "the Decay knob makes it longer");
    p->setStateInformation (state.getData(), (int) state.getSize());
    juce::MessageManager::getInstance()->runDispatchLoopUntil (300);
    play (*p, 44100.0, 512, {}, 3.0);   // let the long hit die away first
    const auto again = play (*p, 44100.0, 512, { { 0.0, 60, 1.0f } }, 0.5);
    float worst = 0; for (int i = 0; i < 22050; ++i) worst = juce::jmax (worst, std::abs (again.getSample (0, i) - first.getSample (0, i)));
    expect (worst < 1.0e-5f, "a saved project comes back the same");

    const auto t0 = juce::Time::getMillisecondCounterHiRes();
    std::vector<std::tuple<double, int, float>> bar; for (int i = 0; i < 80; ++i) bar.push_back ({ i * 0.125, 60, 1.0f });
    play (*p, 44100.0, 256, bar, 10.0);
    std::cout << "      sixteenths for 10 s used " << (juce::Time::getMillisecondCounterHiRes() - t0) / 100.0 << "% of one core" << std::endl;

    if (argc > 2)
    {
        const auto dir = cwd.getChildFile (argv[2]); dir.createDirectory();
        const auto a = play (*p, 44100.0, 512, { { 0.0, 60, 1.0f }, { 0.5, 60, 0.6f }, { 1.0, 63, 1.0f }, { 1.5, 55, 1.0f } }, 2.5);
        auto f = dir.getChildFile ("donk check.wav"); f.deleteFile();
        juce::WavAudioFormat w; if (auto s = f.createOutputStream()) if (std::unique_ptr<juce::AudioFormatWriter> o { w.createWriterFor (s.get(), 44100, 2, 24, {}, 0) }) { s.release(); o->writeFromAudioSampleBuffer (a, 0, a.getNumSamples()); }
       #if ! JUCE_LINUX
        const bool draw = true;
       #else
        const bool draw = juce::SystemStats::getEnvironmentVariable ("DISPLAY", {}).isNotEmpty();
       #endif
        if (draw)
        {
            std::unique_ptr<juce::AudioProcessorEditor> e { p->createEditorIfNeeded() };
            expect (e != nullptr, "its window opens");
            if (e != nullptr) { e->addToDesktop (0); e->setVisible (true); juce::MessageManager::getInstance()->runDispatchLoopUntil (1500);
                std::cout << "      window is " << e->getWidth() << " x " << e->getHeight() << std::endl;
                if (juce::SystemStats::getEnvironmentVariable ("DONK_HOLD", {}).isNotEmpty()) juce::MessageManager::getInstance()->runDispatchLoopUntil (4000); }
        }
    }
    p.reset();
    std::cout << (fails == 0 ? "All good." : juce::String (fails) + " failed.") << std::endl;
    return fails == 0 ? 0 : 1;
}
