// Treats Zap worse than any DAW would: many copies at once, with the audio, the window and the automation all
// pulling in different directions. Built with a sanitizer (cmake -DZAP_SANITIZE=thread, address or realtime) it
// also catches data races, bad memory and anything on the audio thread that could block.
#include "Processor.h"
#include <iostream>
#include <random>
#include <thread>

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter();
static std::atomic<int> fails { 0 };
static void expect (bool ok, const juce::String& what) { if (! ok) { ++fails; std::cout << "FAIL  " << what << std::endl; } }

struct Victim
{
    std::unique_ptr<ZapProcessor> zap { dynamic_cast<ZapProcessor*> (createPluginFilter()) };
    std::mutex stopped;                  // a host never changes the sample rate while it is processing
    std::atomic<bool> stop { false }, wanted { false };   // `wanted`: the audio thread steps aside, or it would never let go
    std::atomic<int> blocks { 0 }, notes { 0 };
    double rate = 44100; int most = 512;
    std::thread audio;

    void prepare (double r, int b)
    {
        wanted = true; const std::lock_guard<std::mutex> l (stopped); wanted = false;
        rate = r; most = b; zap->releaseResources(); zap->setRateAndBufferSizeDetails (r, b); zap->prepareToPlay (r, b);
    }

    void run (unsigned seed)
    {
        audio = std::thread ([this, seed]
        {
            std::mt19937 rng (seed); const auto pick = [&] (int n) { return (int) (rng() % (unsigned) n); };
            juce::MidiBuffer midi; midi.ensureSize (4096);
            juce::AudioBuffer<float> buffer (2, 4096);
            // Linux sets up a loaded library's thread storage on first use. Do that before the clock starts.
            zap->lib.render (0, 0, 0, 0, buffer.getWritePointer (0), 0); zap->lib.release (0, 0, 0); zap->lib.strike (0, 0, 1, 0, 0, 1, 0, nullptr, 0, nullptr, 0, 1, 0, 0, nullptr, 0);
            while (! stop)
            {
                while (wanted) std::this_thread::sleep_for (std::chrono::microseconds (200));
                const std::lock_guard<std::mutex> l (stopped);
                const int n = 1 + pick (most);
                buffer.setSize (2, n, false, false, true); midi.clear();
                for (int i = pick (6); --i >= 0;)
                {
                    const int note = 36 + pick (60);
                    if (pick (3)) { midi.addEvent (juce::MidiMessage::noteOn (1, note, (juce::uint8) (1 + pick (127))), pick (n)); ++notes; }
                    else midi.addEvent (juce::MidiMessage::noteOff (1, note), pick (n));
                }
                if (pick (300) == 0) midi.addEvent (pick (2) ? juce::MidiMessage::allSoundOff (1) : juce::MidiMessage::allNotesOff (1), pick (n));
                // VST3 automation arrives on this thread.
                if (pick (3) == 0) { auto& all = zap->getParameters(); all[pick (all.size())]->setValueNotifyingHost ((float) pick (1001) / 1000.0f); }
                zap->processBlock (buffer, midi);
                const auto top = buffer.getMagnitude (0, n);
                expect (std::isfinite (top) && top < 40.0f, "the sound stays sane, " + juce::String (top));
                ++blocks;
                if (pick (4) == 0) std::this_thread::yield();
            }
        });
    }
    ~Victim() { stop = true; if (audio.joinable()) audio.join(); }
};

int main (int argc, char** argv)
{
    juce::ScopedJuceInitialiser_GUI gui;
    const int seconds = argc > 1 ? juce::String (argv[1]).getIntValue() : 20, copies = argc > 2 ? juce::String (argv[2]).getIntValue() : 10;
    std::mt19937 rng (7); const auto pick = [&] (int n) { return (int) (rng() % (unsigned) n); };
    const auto wait = [] (int ms) { juce::MessageManager::getInstance()->runDispatchLoopUntil (ms); };

    std::vector<std::unique_ptr<Victim>> all;
    for (int i = 0; i < copies; ++i) { all.push_back (std::make_unique<Victim>()); if (! all.back()->zap || ! all.back()->zap->lib.ok()) { std::cout << "FAIL  no engine beside this program" << std::endl; return 1; } all.back()->prepare (44100, 512); all.back()->run ((unsigned) i + 1); }

    const auto start = juce::Time::getMillisecondCounter();
    juce::MemoryBlock saved; all[0]->zap->getStateInformation (saved);
    int done = 0, loads = 0;
    while (juce::Time::getMillisecondCounter() - start < (juce::uint32) seconds * 1000)
    {
        auto& v = *all[(size_t) pick (copies)]; auto& z = *v.zap; const int slot = pick (engines);
        switch (pick (13))
        {
            case 0: case 1: case 2:
            {
                // What the page sends after a roll or a mutation.
                auto page = juce::JSON::parse (z.page()); auto h = page["eng"][slot]["hist"][(int) page["eng"][slot]["cur"]];
                if (auto* o = h.getDynamicObject())
                {
                    o->setProperty ("s", 1 + pick (9999)); o->setProperty ("t", pick (5)); o->setProperty ("v", 1 + pick (4));
                    juce::Array<juce::var> m, k; for (int i = pick (20); --i >= 0;) m.add (juce::Array<juce::var> { pick (99999), 0.6 }); for (int i = 0; i < 8; ++i) k.add (pick (1001) / 1000.0);
                    o->setProperty ("m", m); o->setProperty ("k", k);
                    z.setPage (juce::JSON::toString (page), slot); z.audition (slot, 1.0f);
                }
                break;
            }
            case 3: { const int i = pick (controls); z.gesture (slot, i, true); z.setDial (slot, i, i < dials || i == gateDial ? pick (1001) / 1000.0f : i == levelDial ? -20.0f + (float) pick (26) : (float) pick (1000)); z.gesture (slot, i, false); break; }
            case 4: z.setMulti (pick (2)); break;
            case 5: z.setSelected (slot); break;
            case 6: z.getStateInformation (saved); break;
            case 7: z.setStateInformation (saved.getData(), (int) saved.getSize()); ++loads; break;
            case 8: { const double rates[] { 44100, 48000, 88200, 96000, 192000 }; const int sizes[] { 16, 64, 441, 512, 2048 }; v.prepare (rates[pick (5)], sizes[pick (5)]); break; }
            case 9: { const auto f = juce::File::createTempFile (".wav"); expect (z.write (slot, f) && f.getSize() > 200, "a sound can be saved while it plays"); f.deleteFile(); break; }
            case 10: z.reset(); break;
            case 11: { juce::MemoryBlock junk ((size_t) pick (300)); for (auto& b : junk) b = (char) pick (256); if (pick (2)) { junk = saved; junk.setSize ((size_t) pick ((int) saved.getSize())); } z.setStateInformation (junk.getData(), (int) junk.getSize()); break; }
            case 12: z.audition (slot, 0.7f); if (pick (2)) z.letGo (slot); break;
        }
        ++done; if (pick (3) == 0) wait (2);
        if (pick (60) == 0) { const auto i = (size_t) pick (copies); all[i].reset(); all[i] = std::make_unique<Victim>(); all[i]->prepare (48000, 256); all[i]->run ((unsigned) done); }
    }
    int blocks = 0, notes = 0; for (auto& v : all) { blocks += v->blocks; notes += v->notes; }
    all.clear(); wait (50);
    std::cout << copies << " Zaps, " << done << " clicks, " << loads << " project loads, " << blocks << " blocks and " << notes << " notes in " << seconds << " s" << std::endl;
    std::cout << (fails ? "FAILED" : "All good.") << std::endl;
    return fails ? 1 : 0;
}
