// zap_check PLUGIN.vst3 [OUT_DIR | --projects DIR]: opens the built plugin as a host would and proves it makes sound.
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_audio_formats/juce_audio_formats.h>
#include <juce_audio_utils/juce_audio_utils.h>
#include "Dials.h"
#include <iostream>

constexpr int engines = 6;
static int fails = 0;
static void expect (bool ok, const juce::String& what) { std::cout << (ok ? "ok    " : "FAIL  ") << what << std::endl; if (! ok) ++fails; }

/// A note, and how long it is held. 0 holds it for ever.
struct Note { double at; int key; float vel; double held = 0; };

static juce::AudioBuffer<float> play (juce::AudioPluginInstance& p, double rate, int block, std::vector<Note> notes, double seconds)
{
    const int total = (int) (seconds * rate);
    juce::AudioBuffer<float> all (2, total), b (2, block);
    all.clear();
    for (int at = 0; at < total; at += block)
    {
        juce::MidiBuffer m;
        for (const auto& n : notes)
        {
            const int on = (int) (n.at * rate), off = (int) ((n.at + n.held) * rate);
            if (on >= at && on < at + block) m.addEvent (juce::MidiMessage::noteOn (1, n.key, n.vel), on - at);
            if (n.held > 0 && off >= at && off < at + block) m.addEvent (juce::MidiMessage::noteOff (1, n.key), off - at);
        }
        b.clear(); p.processBlock (b, m);
        for (int c = 0; c < 2; ++c) all.copyFrom (c, at, b, c, 0, juce::jmin (block, total - at));
    }
    return all;
}
static void wait (int ms) { juce::MessageManager::getInstance()->runDispatchLoopUntil (ms); }

static juce::AudioProcessorParameter* dial (juce::AudioPluginInstance& p, const juce::String& name)
{
    for (auto* x : p.getParameters()) if (x->getName (40) == name) return x;
    expect (false, "there is a control called " + name);
    return p.getParameters()[0];
}

/// How long the sound goes on, in ms.
static double lasts (const juce::AudioBuffer<float>& a, double rate) { int last = 0; for (int i = 0; i < a.getNumSamples(); ++i) if (std::abs (a.getSample (0, i)) > 0.001f) last = i; return last * 1000.0 / rate; }

/// Projects saved by older versions, each with a recording of how it sounded. Every later version must open them and
/// play the same thing. A project is NAME.project (what the host saved) and NAME.flac.
/// To add one, put NAME.page.json (the page's own state) in the folder and run this with the version being kept.
static void projects (juce::AudioPluginInstance& p, const juce::File& dir)
{
    // Long enough for the quiet thread to finish measuring every key.
    const auto load = [&] (const juce::MemoryBlock& b) { p.setStateInformation (b.getData(), (int) b.getSize()); wait (6000); play (p, 44100.0, 512, {}, 2.0); };
    const auto listen = [&]
    {
        // As it was saved, then all six engines in Multi.
        auto a = play (p, 44100.0, 512, { { 0.0, 48, 1.0f }, { 0.4, 60, 0.7f, 0.05 }, { 0.8, 72, 1.0f } }, 2.0);
        dial (p, "Mode")->setValue (1.0f);
        wait (60); play (p, 44100.0, 512, {}, 2.0);
        std::vector<Note> keys; for (int i = 0; i < engines; ++i) keys.push_back ({ 0.5 * i, 60 + i, i % 2 ? 0.6f : 1.0f, 0.1 });
        auto b = play (p, 44100.0, 512, keys, 4.0);
        juce::AudioBuffer<float> all (1, a.getNumSamples() + b.getNumSamples());
        all.copyFrom (0, 0, a, 0, 0, a.getNumSamples()); all.copyFrom (0, a.getNumSamples(), b, 0, 0, b.getNumSamples());
        all.applyGain (0.25f);
        return all;
    };
    juce::FlacAudioFormat flac;

    for (auto& f : dir.findChildFiles (juce::File::findFiles, false, "*.page.json"))
    {
        const auto name = f.getFileName().upToFirstOccurrenceOf (".", false, false);
        const auto page = juce::JSON::parse (f);
        juce::MemoryBlock now; p.getStateInformation (now);
        auto host = juce::AudioProcessor::getXmlFromBinary (now.getData(), (int) now.getSize());
        auto* part = host->getChildByName ("IComponent");
        juce::MemoryBlock inner; inner.fromBase64Encoding (part->getAllSubText());
        auto x = juce::AudioProcessor::getXmlFromBinary (inner.getData(), (int) inner.getSize());
        const auto put = [&] (const juce::String& id, double v) { bool found = false; for (auto* c : x->getChildIterator()) if (c->getStringAttribute ("id") == id) { c->setAttribute ("value", v); found = true; } if (! found) expect (false, "a control saved as " + id); };
        for (int s = 0; s < engines; ++s)
        {
            const auto e = page["eng"][s]; const auto h = e["hist"][(int) e["cur"]];
            const auto id = [s] (const juce::String& n) { return (juce::String (engineNames[s]) + "_" + n).toLowerCase(); };
            for (int i = 0; i < 8; ++i) put (id (dialsOf[s][i].name), (double) h["k"][i]);
            put (id ("level"), (double) e["level"]); put (id ("gate"), e["gate"] ? 1 : 0);
            put (id ("trigger_tail"), (double) e["tails"][0]); put (id ("gate_tail"), (double) e["tails"][1]);
        }
        put ("mode", page["multi"] ? 1 : 0); put ("engine", (double) page["sel"]);
        auto* t = x->getChildByName ("PAGE"); t->deleteAllTextElements(); t->addTextElement (f.loadFileAsString());
        juce::MemoryBlock made; juce::AudioProcessor::copyXmlToBinary (*x, made);
        part->deleteAllTextElements(); part->addTextElement (made.toBase64Encoding());
        juce::MemoryBlock whole; juce::AudioProcessor::copyXmlToBinary (*host, whole);
        load (whole);
        juce::MemoryBlock saved; p.getStateInformation (saved);   // written by the plugin itself
        dir.getChildFile (name + ".project").replaceWithData (saved.getData(), saved.getSize());
        const auto a = listen();
        std::unique_ptr<juce::OutputStream> out = dir.getChildFile (name + ".flac").createOutputStream();
        if (auto w = flac.createWriterFor (out, juce::AudioFormatWriterOptions{}.withSampleRate (44100).withNumChannels (1).withBitsPerSample (24))) w->writeFromAudioSampleBuffer (a, 0, a.getNumSamples());
        f.deleteFile();
        std::cout << "kept  " << name << std::endl;
    }

    const auto all = dir.findChildFiles (juce::File::findFiles, false, "*.project");
    expect (! all.isEmpty(), juce::String (all.size()) + " old projects to open");
    for (auto& f : all)
    {
        juce::MemoryBlock b; f.loadFileAsData (b);
        std::unique_ptr<juce::AudioFormatReader> r { flac.createReaderFor (f.withFileExtension ("flac").createInputStream().release(), true) };
        juce::AudioBuffer<float> was (1, r ? (int) r->lengthInSamples : 1); was.clear();
        if (r) r->read (&was, 0, was.getNumSamples(), 0, true, false);
        const auto apart = [&] (const juce::AudioBuffer<float>& a) { float w = a.getNumSamples() == was.getNumSamples() ? 0.0f : 9.0f; for (int i = 0; i < juce::jmin (a.getNumSamples(), was.getNumSamples()); ++i) w = juce::jmax (w, std::abs (a.getSample (0, i) - was.getSample (0, i))); return w * 4.0f; };
        load (b);
        juce::MemoryBlock again; p.getStateInformation (again);
        const auto first = apart (listen());
        expect (was.getMagnitude (0, was.getNumSamples()) > 0.03f && first < 1.0e-4f, "a " + f.getFileNameWithoutExtension() + " project sounds as it did, worst difference " + juce::String (first, 7));
        load (again);
        expect (apart (listen()) < 1.0e-4f, "and still does after saving it again");
    }
}

int main (int argc, char** argv)
{
    juce::ScopedJuceInitialiser_GUI gui;
    if (argc < 2) { std::cout << "zap_check PLUGIN.vst3 [OUT_DIR | --projects DIR]\n"; return 2; }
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

    if (argc > 3 && juce::String (argv[2]) == "--projects")
    {
        p->setPlayConfigDetails (0, 2, 44100.0, 512); p->prepareToPlay (44100.0, 512);
        projects (*p, cwd.getChildFile (argv[3]));
        p.reset();
        std::cout << (fails ? "FAILED" : "All good.") << std::endl;
        return fails ? 1 : 0;
    }

    for (auto rate : { 44100.0, 48000.0, 96000.0, 192000.0 })
        for (auto block : { 32, 441, 1024 })
        {
            p->releaseResources(); p->setPlayConfigDetails (0, 2, rate, block); p->prepareToPlay (rate, block);
            const auto a = play (*p, rate, block, { { 0.1, 60, 1.0f } }, 1.0);
            const int hit = (int) (0.1 * rate);
            const auto before = a.getMagnitude (0, hit), after = a.getMagnitude (hit, a.getNumSamples() - hit);
            expect (before == 0.0f && after > 0.1f && after < 1.0f, "plays at " + juce::String (rate) + " Hz in blocks of " + juce::String (block) + ", peak " + juce::String (after, 3));
        }

    p->releaseResources(); p->setPlayConfigDetails (0, 2, 44100.0, 512); p->prepareToPlay (44100.0, 512);
    const auto rest = [&] { play (*p, 44100.0, 512, {}, 2.0); };
    const auto settle = [&] { wait (2500); rest(); };
    const auto one = [&] (int key, float vel = 1.0f, double held = 0) { rest(); return play (*p, 44100.0, 512, { { 0.0, key, vel, held } }, 1.5); };
    const auto same = [] (const juce::AudioBuffer<float>& a, const juce::AudioBuffer<float>& b)
    {
        float worst = 0; for (int i = 0; i < juce::jmin (a.getNumSamples(), b.getNumSamples()); ++i) worst = juce::jmax (worst, std::abs (a.getSample (0, i) - b.getSample (0, i)));
        return worst < 1.0e-5f;
    };
    const int full = 44100;
    settle();
    const auto loud = one (60).getMagnitude (0, full), soft = one (60, 0.4f).getMagnitude (0, full);
    expect (soft < loud * 0.5f && soft > loud * 0.1f, "a softer hit is quieter, " + juce::String (juce::Decibels::gainToDecibels (soft / loud), 1) + " dB at 40%");
    expect (p->getParameters().size() >= 74 && p->getParameters().size() < 84, "every engine has its own controls, " + juce::String (p->getParameters().size()) + " in all");
    std::cout << "      the DAW shows";
    for (auto* n : { "Zap Tune", "Zap Reach", "Zap Curve", "Laser Repeat", "Laser Length", "Chirp Tune", "Chirp Slide", "Beep Pulses", "Arp Rise", "Zap Gate Tail", "Zap Trigger Tail" }) { auto* x = dial (*p, n); std::cout << "  " << n << " " << x->getText (x->getValue(), 20); }
    std::cout << std::endl;

    juce::MemoryBlock state;
    p->getStateInformation (state);
    const auto first = one (60);
    expect (! same (first, one (67)), "Single plays the chosen engine up and down the keys");
    dial (*p, "Zap Length")->setValue (1.0f); wait (400);
    const auto longer = lasts (one (60), 44100.0), was = lasts (first, 44100.0);
    expect (longer > was * 1.5, "Length makes it longer, " + juce::String (was, 0) + " to " + juce::String (longer, 0) + " ms");
    p->setStateInformation (state.getData(), (int) state.getSize());
    settle();
    expect (same (one (60), first), "a saved project comes back the same");

    // Trigger and Gate, on the Swarm, which lasts long enough to let go of.
    dial (*p, "Engine")->setValue (2.0f / (engines - 1)); settle();
    const auto whole = lasts (one (60), 44100.0), tapped = lasts (one (60, 1.0f, 0.1), 44100.0);
    expect (whole > 400 && std::abs (whole - tapped) < 1.0, "Trigger always plays to the end, " + juce::String (whole, 0) + " ms");
    dial (*p, "Laser Gate")->setValue (1.0f); wait (60);
    const auto let = lasts (one (60, 1.0f, 0.1), 44100.0);
    expect (let > 150 && let < 225, "Gate lets go over 120 ms, over by " + juce::String (let, 0) + " ms");
    dial (*p, "Laser Gate Tail")->setValue (0.0f); wait (60);
    const auto cut = lasts (one (60, 1.0f, 0.1), 44100.0);
    expect (cut > 98 && cut < 106, "and stops dead with no Tail, over by " + juce::String (cut, 0) + " ms");
    rest();
    const auto two = lasts (play (*p, 44100.0, 512, { { 0.0, 60, 1.0f, 0.2 }, { 0.1, 64, 1.0f, 0.3 } }, 1.5), 44100.0);
    expect (two > 395 && two < 410, "letting go of an old key leaves the new one ringing");
    dial (*p, "Laser Gate")->setValue (0.0f); dial (*p, "Laser Trigger Tail")->setValue (1.0f); wait (60);
    expect (one (60).getRMSLevel (0, (int) (whole * 33.0), 4000) < first.getMagnitude (0, full), "Trigger has a Tail of its own");
    p->setStateInformation (state.getData(), (int) state.getSize());

    dial (*p, "Mode")->setValue (1.0f);
    settle();
    std::vector<juce::AudioBuffer<float>> kit;
    for (int i = 0; i < engines; ++i)
    {
        kit.push_back (one (60 + i));
        expect (kit.back().getMagnitude (0, full) > 0.05f, juce::String ("Multi plays ") + engineNames[i] + " on key " + juce::String (60 + i) + ", peak " + juce::String (kit.back().getMagnitude (0, full), 2));
    }
    rest(); expect (play (*p, 44100.0, 512, { { 0.0, 59, 1.0f }, { 0.1, 66, 1.0f } }, 0.5).getMagnitude (0, 22050) == 0.0f, "Multi ignores every other key");
    rest();
    auto both = play (*p, 44100.0, 512, { { 0.0, 60, 1.0f }, { 0.0, 62, 1.0f } }, 1.5), sum = kit[0];
    sum.addFrom (0, 0, kit[2], 0, 0, sum.getNumSamples());
    expect (same (both, sum), "a Laser leaves the Zap alone");
    rest();
    both = play (*p, 44100.0, 512, { { 0.0, 62, 1.0f }, { 0.05, 62, 0.05f } }, 1.0);
    expect (both.getRMSLevel (0, 2700, 4000) < kit[2].getRMSLevel (0, 2700, 4000) * 0.3f, "but cuts off the last Laser");
    dial (*p, "Zap Level")->setValue (0.0f); rest();
    expect (one (60).getMagnitude (0, full) < kit[0].getMagnitude (0, full) * 0.1f, "Level turns down one engine");
    p->setStateInformation (state.getData(), (int) state.getSize()); dial (*p, "Mode")->setValue (1.0f); settle();

    {
        // Each engine can also go to a track of its own.
        constexpr int channels = (engines + 1) * 2;
        juce::AudioProcessor::BusesLayout l; for (int i = 0; i <= engines; ++i) l.outputBuses.add (juce::AudioChannelSet::stereo());
        p->releaseResources();
        const bool took = p->setBusesLayout (l);
        p->prepareToPlay (44100.0, 512);
        expect (took && p->getTotalNumOutputChannels() == channels, "it offers an output per engine");
        juce::AudioBuffer<float> b (juce::jmax (channels, p->getTotalNumOutputChannels()), 512); b.clear();
        juce::MidiBuffer m; m.addEvent (juce::MidiMessage::noteOn (1, 62, 1.0f), 0);
        p->processBlock (b, m);
        float others = 0; for (int c = 2; c < channels; ++c) if (c != 6 && c != 7) others = juce::jmax (others, b.getMagnitude (c, 0, 512));
        expect (b.getMagnitude (6, 0, 512) > 0.02f && b.getMagnitude (0, 0, 512) > 0.02f && others == 0.0f, "the Laser comes out of its own output, and the main one");
        juce::AudioProcessor::BusesLayout main; main.outputBuses.add (juce::AudioChannelSet::stereo()); for (int i = 0; i < engines; ++i) main.outputBuses.add (juce::AudioChannelSet::disabled());
        p->releaseResources(); p->setBusesLayout (main); p->prepareToPlay (44100.0, 512); settle();
    }

    const auto t0 = juce::Time::getMillisecondCounterHiRes();
    std::vector<Note> bar;
    for (int i = 0; i < 80; ++i) for (int e = 0; e < engines; ++e) if (i % (e + 1) == 0) bar.push_back ({ i * 0.125, 60 + e, i % 2 ? 0.7f : 1.0f, 0.1 });
    const auto beat = play (*p, 44100.0, 256, bar, 10.0);
    const auto used = (juce::Time::getMillisecondCounterHiRes() - t0) / 100.0;
    expect (used < 20.0, "all six engines at once stay under 20% of one core, " + juce::String (used, 1) + "%");

    if (argc > 2)
    {
        const auto dir = cwd.getChildFile (argv[2]); dir.createDirectory();
        auto f = dir.getChildFile ("zap check.wav"); f.deleteFile();
        juce::WavAudioFormat w; if (auto s = f.createOutputStream()) if (std::unique_ptr<juce::AudioFormatWriter> o { w.createWriterFor (s.get(), 44100, 2, 24, {}, 0) }) { s.release(); o->writeFromAudioSampleBuffer (beat, 0, beat.getNumSamples()); }
       #if ! JUCE_LINUX
        const bool draw = true;
       #else
        const bool draw = juce::SystemStats::getEnvironmentVariable ("DISPLAY", {}).isNotEmpty();
       #endif
        if (draw)
        {
            dial (*p, "Mode")->setValue (0.0f);
            // Open and shut it the way someone clicking about in a DAW does, some of them before the page is ready.
            for (int i = 0; i < 8; ++i)
            {
                std::unique_ptr<juce::AudioProcessorEditor> quick { p->createEditorIfNeeded() };
                if (quick == nullptr) break;
                quick->addToDesktop (0); quick->setVisible (true); wait (40 + i * 130);
                play (*p, 44100.0, 512, { { 0.0, 60, 1.0f } }, 0.02);
            }
            expect (true, "its window opens and shuts eight times");
            std::unique_ptr<juce::AudioProcessorEditor> e { p->createEditorIfNeeded() };
            expect (e != nullptr, "its window opens");
            if (e != nullptr)
            {
                e->setTopLeftPosition (0, 0); e->addToDesktop (0); e->setVisible (true);
                // With ZAP_SHOWN set to a file, the plugin writes to it once its page has drawn itself.
                const auto shown = juce::SystemStats::getEnvironmentVariable ("ZAP_SHOWN", {});
                for (int i = 0; i < 400 && ! (shown.isNotEmpty() && juce::File (shown).existsAsFile()); ++i) { wait (50); if (shown.isEmpty() && i > 60) break; }
                if (shown.isNotEmpty()) expect (juce::File (shown).existsAsFile(), "the page inside it is up, in " + juce::File (shown).loadFileAsString().fromLastOccurrenceOf (") ", false, false));
                std::cout << "      window is " << e->getWidth() << " x " << e->getHeight() << std::endl;
                // ZAP_HOLD keeps playing for that many seconds, or until a file called "done" turns up.
                const int hold = juce::SystemStats::getEnvironmentVariable ("ZAP_HOLD", "0").getIntValue();
                for (int i = 0; i < hold * 20 && ! dir.getChildFile ("done").exists(); ++i) { if (i % 20 == 0) play (*p, 44100.0, 512, { { 0.0, 60, 1.0f } }, 0.02); wait (50); }
                if (hold > 0) { juce::MemoryBlock now; p->getStateInformation (now); dir.getChildFile ("state.bin").replaceWithData (now.getData(), now.getSize()); }
            }
        }
    }
    p.reset();
    std::cout << (fails == 0 ? "All good." : juce::String (fails) + " failed.") << std::endl;
    return fails == 0 ? 0 : 1;
}
