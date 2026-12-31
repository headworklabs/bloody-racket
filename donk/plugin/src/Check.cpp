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

    const auto dial = [&] (const juce::String& name) -> juce::AudioProcessorParameter*
    {
        for (auto* x : p->getParameters()) if (x->getName (40) == name) return x;
        expect (false, "there is a control called " + name);
        return p->getParameters()[0];
    };
    const auto wait = [] (int ms) { juce::MessageManager::getInstance()->runDispatchLoopUntil (ms); };
    const auto rest = [&] { play (*p, 44100.0, 512, {}, 4.0); };
    const auto same = [] (const juce::AudioBuffer<float>& a, const juce::AudioBuffer<float>& b)
    {
        float worst = 0; for (int i = 0; i < juce::jmin (a.getNumSamples(), b.getNumSamples()); ++i) worst = juce::jmax (worst, std::abs (a.getSample (0, i) - b.getSample (0, i)));
        return worst < 1.0e-5f;
    };
    expect (p->getParameters().size() >= 65 && p->getParameters().size() < 80, "every engine has its own controls, " + juce::String (p->getParameters().size()) + " in all");

    juce::MemoryBlock state;
    p->getStateInformation (state);
    rest();
    const auto first = play (*p, 44100.0, 512, { { 0.0, 60, 1.0f } }, 0.5);
    expect (! same (first, play (*p, 44100.0, 512, { { 0.0, 67, 1.0f } }, 0.5)), "Single plays the snare up and down the keys");
    dial ("Snare Decay")->setValue (0.9f);
    wait (400);
    const auto changed = play (*p, 44100.0, 512, { { 0.0, 60, 1.0f } }, 0.5);
    expect (changed.getRMSLevel (0, 8000, 8000) > first.getRMSLevel (0, 8000, 8000) * 1.5f, "Decay makes it longer");
    p->setStateInformation (state.getData(), (int) state.getSize());
    wait (300); rest();
    expect (same (play (*p, 44100.0, 512, { { 0.0, 60, 1.0f } }, 0.5), first), "a saved project comes back the same");

    dial ("Mode")->setValue (1.0f);
    wait (100); rest();
    std::vector<juce::AudioBuffer<float>> kit;
    for (int i = 0; i < 7; ++i)
    {
        rest(); kit.push_back (play (*p, 44100.0, 512, { { 0.0, 60 + i, 1.0f } }, 1.0));
        expect (kit.back().getMagnitude (0, 44100) > 0.1f, "Multi plays key " + juce::String (60 + i) + ", peak " + juce::String (kit.back().getMagnitude (0, 44100), 2));
    }
    rest(); expect (play (*p, 44100.0, 512, { { 0.0, 59, 1.0f }, { 0.1, 67, 1.0f } }, 0.5).getMagnitude (0, 22050) == 0.0f, "Multi ignores every other key");
    rest();
    auto both = play (*p, 44100.0, 512, { { 0.0, 60, 1.0f }, { 0.0, 65, 1.0f } }, 1.0), sum = kit[0];
    sum.addFrom (0, 0, kit[5], 0, 0, 44100);
    expect (same (both, sum), "a metal hit leaves the kick alone");
    rest();
    both = play (*p, 44100.0, 512, { { 0.0, 65, 1.0f }, { 0.02, 65, 0.05f } }, 1.0);
    expect (both.getRMSLevel (0, 1300, 1500) < kit[5].getRMSLevel (0, 1300, 1500) * 0.2f, "but cuts off the last metal hit");
    dial ("Kick Level")->setValue (0.0f); rest();
    expect (play (*p, 44100.0, 512, { { 0.0, 60, 1.0f } }, 0.5).getMagnitude (0, 22050) < kit[0].getMagnitude (0, 22050) * 0.1f, "Level turns down one engine");
    p->setStateInformation (state.getData(), (int) state.getSize()); dial ("Mode")->setValue (1.0f); wait (300); rest();

    {
        // Each engine can also go to a track of its own.
        juce::AudioProcessor::BusesLayout l; for (int i = 0; i < 8; ++i) l.outputBuses.add (juce::AudioChannelSet::stereo());
        p->releaseResources();
        const bool took = p->setBusesLayout (l);
        p->prepareToPlay (44100.0, 512);
        expect (took && p->getTotalNumOutputChannels() == 16, "it offers an output per engine");
        juce::AudioBuffer<float> b (juce::jmax (16, p->getTotalNumOutputChannels()), 512); b.clear();
        juce::MidiBuffer m; m.addEvent (juce::MidiMessage::noteOn (1, 62, 1.0f), 0);
        p->processBlock (b, m);
        float others = 0; for (int c = 2; c < 16; ++c) if (c != 6 && c != 7) others = juce::jmax (others, b.getMagnitude (c, 0, 512));
        expect (b.getMagnitude (6, 0, 512) > 0.05f && b.getMagnitude (0, 0, 512) > 0.05f && others == 0.0f, "the Donk engine comes out of its own output, and the main one");
        juce::AudioProcessor::BusesLayout one; one.outputBuses.add (juce::AudioChannelSet::stereo()); for (int i = 0; i < 7; ++i) one.outputBuses.add (juce::AudioChannelSet::disabled());
        p->releaseResources(); p->setBusesLayout (one); p->prepareToPlay (44100.0, 512); rest();
    }

    const auto t0 = juce::Time::getMillisecondCounterHiRes();
    std::vector<std::tuple<double, int, float>> bar;
    for (int i = 0; i < 80; ++i) { bar.push_back ({ i * 0.125, 66, 1.0f }); if (i % 4 == 0) bar.push_back ({ i * 0.125, 60, 1.0f }); if (i % 8 == 4) bar.push_back ({ i * 0.125, 63, 1.0f }); if (i % 3 == 0) { bar.push_back ({ i * 0.125, 62, 1.0f }); bar.push_back ({ i * 0.125, 64, 1.0f }); } }
    play (*p, 44100.0, 256, bar, 10.0);
    std::cout << "      a busy five-part beat used " << juce::String ((juce::Time::getMillisecondCounterHiRes() - t0) / 100.0, 1) << "% of one core" << std::endl;

    if (argc > 2)
    {
        const auto dir = cwd.getChildFile (argv[2]); dir.createDirectory();
        const auto a = play (*p, 44100.0, 512, bar, 10.0);
        auto f = dir.getChildFile ("donk check.wav"); f.deleteFile();
        juce::WavAudioFormat w; if (auto s = f.createOutputStream()) if (std::unique_ptr<juce::AudioFormatWriter> o { w.createWriterFor (s.get(), 44100, 2, 24, {}, 0) }) { s.release(); o->writeFromAudioSampleBuffer (a, 0, a.getNumSamples()); }
       #if ! JUCE_LINUX
        const bool draw = true;
       #else
        const bool draw = juce::SystemStats::getEnvironmentVariable ("DISPLAY", {}).isNotEmpty();
       #endif
        if (draw)
        {
            dial ("Mode")->setValue (0.0f);
            std::unique_ptr<juce::AudioProcessorEditor> e { p->createEditorIfNeeded() };
            expect (e != nullptr, "its window opens");
            if (e != nullptr)
            {
                e->setTopLeftPosition (0, 0); e->addToDesktop (0); e->setVisible (true);
                // With DONK_SHOWN set to a file, the plugin writes to it once its page has drawn itself.
                const auto shown = juce::SystemStats::getEnvironmentVariable ("DONK_SHOWN", {});
                for (int i = 0; i < 400 && ! (shown.isNotEmpty() && juce::File (shown).existsAsFile()); ++i) { wait (50); if (shown.isEmpty() && i > 60) break; }
                if (shown.isNotEmpty()) expect (juce::File (shown).existsAsFile(), "the page inside it is up, in " + juce::File (shown).loadFileAsString().fromLastOccurrenceOf (") ", false, false));
                std::cout << "      window is " << e->getWidth() << " x " << e->getHeight() << std::endl;
                // DONK_HOLD keeps playing for that many seconds, or until a file called "done" turns up.
                const int hold = juce::SystemStats::getEnvironmentVariable ("DONK_HOLD", "0").getIntValue();
                for (int i = 0; i < hold * 20 && ! dir.getChildFile ("done").exists(); ++i) { if (i % 20 == 0) play (*p, 44100.0, 512, { { 0.0, 60, 1.0f } }, 0.02); wait (50); }
                if (hold > 0) { juce::MemoryBlock now; p->getStateInformation (now); dir.getChildFile ("state.bin").replaceWithData (now.getData(), now.getSize()); }
            }
        }
    }
    p.reset();
    std::cout << (fails == 0 ? "All good." : juce::String (fails) + " failed.") << std::endl;
    return fails == 0 ? 0 : 1;
}
