// The window: zap/ui in a web view, and the messages between that page and the sound.
#if defined (_WIN32)
 #define NOMINMAX
 #include <windows.h>
#endif
#include "Processor.h"
#include "BinaryData.h"

using Web = juce::WebBrowserComponent;
constexpr int pageWidth = 660, pageHeight = 760;
static const juce::Colour ink { 0xff0b0b0d }, paper { 0xffffffff };

static juce::var message (const char* type, std::initializer_list<std::pair<const char*, juce::var>> fields = {})
{
    auto* o = new juce::DynamicObject();
    o->setProperty ("t", type);
    for (auto& [k, v] : fields) o->setProperty (k, v);
    return o;
}

class ZapEditor : public juce::AudioProcessorEditor, public juce::DragAndDropContainer, private juce::Timer
{
public:
    explicit ZapEditor (ZapProcessor& d) : AudioProcessorEditor (d), zap (d)
    {
        const auto options = pageOptions();
        if (! zap.lib.ok())                      problem = "Zap can't find its sound engine.\n\nCopy the whole Zap.vst3 folder, not just the file inside it.";
        else if (! Web::areOptionsSupported (options)) problem = noWindow;
        else
        {
            web = std::make_unique<Web> (options);
            addAndMakeVisible (*web);
        }
        // Read the saved width first: setting the limits resizes the window.
        const int w = juce::jlimit (pageWidth * 6 / 10, pageWidth * 2, (int) zap.params.state.getProperty ("width", pageWidth));
        setResizable (true, false);
        getConstrainer()->setFixedAspectRatio ((double) pageWidth / pageHeight);
        setResizeLimits (pageWidth * 6 / 10, pageHeight * 6 / 10, pageWidth * 2, pageHeight * 2);
        setSize (w, juce::roundToInt (w * (double) pageHeight / pageWidth));
        if (web) web->goToURL (Web::getResourceProviderRoot());
        startTimerHz (60);
    }

    void paint (juce::Graphics& g) override
    {
        g.fillAll (ink);
        if (problem.isEmpty()) return;
        g.setColour (paper); g.setFont (juce::FontOptions (17.0f));
        g.drawFittedText (problem, getLocalBounds().reduced (50), juce::Justification::centred, 12);
    }

    void resized() override
    {
        if (web) web->setBounds (getLocalBounds());
        zap.params.state.setProperty ("width", getWidth(), nullptr);
    }

private:
    Web::Options pageOptions()
    {
       #if JUCE_WINDOWS
        const auto home = juce::File::getSpecialLocation (juce::File::windowsLocalAppData);
       #else
        const auto home = juce::File::getSpecialLocation (juce::File::tempDirectory);
       #endif
        const auto data = home.getChildFile ("Bloody Racket").getChildFile ("Zap window");
        return Web::Options {}
           #if JUCE_WINDOWS
            .withBackend (Web::Options::Backend::webview2)
           #endif
            .withWinWebView2Options (Web::Options::WinWebView2 {}.withUserDataFolder (data).withStatusBarDisabled().withBuiltInErrorPageDisabled().withBackgroundColour (ink))
            .withKeepPageLoadedWhenBrowserIsHidden()
            .withNativeIntegrationEnabled()
            .withEventListener ("zap", [this] (const juce::var& m) { heard (m); })
            .withResourceProvider ([] (const juce::String& path) -> std::optional<Web::Resource>
            {
                if (path != "/" && path != "/index.html") return std::nullopt;
                const auto* p = reinterpret_cast<const std::byte*> (BinaryData::zap_html);
                return Web::Resource { { p, p + BinaryData::zap_htmlSize }, "text/html" };
            });
    }

    void say (const juce::var& m) { if (web) web->emitEventIfBrowserIsVisible ("zap", m); }

    //== From the page =========================================================
    void heard (const juce::var& m)
    {
        const auto t = m["t"].toString();
        const int slot = juce::jlimit (0, engines - 1, (int) m["slot"]), i = juce::jlimit (0, controls - 1, (int) m["i"]);

        if (t == "ready")            { ready = true; problem.clear(); web->setVisible (true); introduce(); }
        else if (t == "commit")      { zap.setPage (m["json"].toString(), slot); look (slot); }
        else if (t == "store")       zap.setPage (m["json"].toString());
        else if (t == "knob")        { zap.setDial (slot, i, (float) m["v"]); look (slot); }
        else if (t == "grab")        zap.gesture (slot, i, true);
        else if (t == "drop")        zap.gesture (slot, i, false);
        else if (t == "strike")      { zap.audition (slot, (float) m["vel"]); mine |= 1u << slot; }
        else if (t == "release")     { zap.letGo (slot); mineEnded |= 1u << slot; }
        else if (t == "mode")        { zap.setMulti ((bool) m["on"]); shownMulti = zap.multi(); }
        else if (t == "select")      { zap.setSelected (slot); shownSlot = zap.selected(); }
        else if (t == "presets")     say (message ("presets", { { "json", presets() } }));
        else if (t == "savePresets") { auto f = ZapProcessor::presetFile(); f.getParentDirectory().createDirectory(); f.replaceWithText (m["json"].toString()); }
        else if (t == "save")        save (slot, m["name"].toString());
        else if (t == "drag")        drag (slot, m["name"].toString());
        else if (t == "focus")       giveBackKeyboard();
        else if (t == "shown")       { if (const auto f = juce::SystemStats::getEnvironmentVariable ("ZAP_SHOWN", {}); f.isNotEmpty()) juce::File (f).replaceWithText (m["agent"].toString()); }
    }

    static juce::String presets()
    {
        const auto s = ZapProcessor::presetFile().loadFileAsString();
        return juce::JSON::parse (s).isArray() ? s : juce::String ("[]");
    }

    /// Everything the page needs to draw itself. The knobs come separately: automation may have moved them.
    void introduce()
    {
        juce::Array<juce::var> all;
        for (int s = 0; s < engines; ++s)
        {
            juce::Array<juce::var> k;
            for (int i = 0; i < controls; ++i) k.add (zap.dial (s, i));
            all.add (k);
            look (s);
        }
        shownMulti = zap.multi(); shownSlot = zap.selected(); shownLoads = zap.loads;
        say (message ("init", { { "json", zap.page() }, { "presets", presets() }, { "knobs", all }, { "multi", shownMulti }, { "sel", shownSlot } }));
    }

    void look (int slot) { for (int i = 0; i < controls; ++i) shown[(size_t) slot][(size_t) i] = zap.dial (slot, i); }

    //== To the page ===========================================================
    void timerCallback() override
    {
        if (! ready)
        {
            // A web view that never starts would otherwise be a black window with no explanation.
            if (web != nullptr && problem.isEmpty() && juce::Time::getMillisecondCounter() - opened > 8000)
            {
                problem = noWindow;
                web->setVisible (false);
                repaint();
            }
            return;
        }
        if (zap.loads != shownLoads) { introduce(); return; }

        const auto hits = zap.struck.exchange (0), offs = zap.ended.exchange (0);
        for (int s = 0; s < engines; ++s)
        {
            if ((hits >> s & 1u) == 0) continue;
            // The page has already shown the hits it asked for.
            if (mine >> s & 1u) mine &= ~(1u << s);
            else say (message ("hit", { { "slot", s }, { "vel", zap.struckVelocity[(size_t) s].load() } }));
        }
        for (int s = 0; s < engines; ++s)
        {
            if ((offs >> s & 1u) == 0) continue;
            if (mineEnded >> s & 1u) mineEnded &= ~(1u << s);
            else say (message ("off", { { "slot", s } }));
        }
        for (int s = 0; s < engines; ++s)
            for (int i = 0; i < controls; ++i)
                if (const auto v = zap.dial (s, i); std::abs (v - shown[(size_t) s][(size_t) i]) > 1.0e-6f)
                {
                    shown[(size_t) s][(size_t) i] = v;
                    say (message ("param", { { "slot", s }, { "i", i }, { "v", v } }));
                }
        if (zap.multi() != shownMulti)   { shownMulti = zap.multi(); say (message ("mode", { { "on", shownMulti } })); }
        if (zap.selected() != shownSlot) { shownSlot = zap.selected(); say (message ("select", { { "slot", shownSlot } })); }
    }

    //== Files =================================================================
    static juce::String safe (const juce::String& name) { const auto n = juce::File::createLegalFileName (name); return n.isEmpty() ? juce::String ("Zap.wav") : n; }

    /// Projects point at the file you drop, so it goes somewhere that lasts, not in a temporary folder.
    void drag (int slot, const juce::String& name)
    {
        const auto file = ZapProcessor::folder().getChildFile ("Dragged").getChildFile (safe (name)).getNonexistentSibling();
        if (zap.write (slot, file)) performExternalDragDropOfFiles ({ file.getFullPathName() }, false, this);
    }

    void save (int slot, const juce::String& name)
    {
        static juce::File last = ZapProcessor::folder().getChildFile ("Saved");
        last.createDirectory();
        chooser = std::make_unique<juce::FileChooser> ("Save this sound", last.getChildFile (safe (name)), "*.wav");
        chooser->launchAsync (juce::FileBrowserComponent::saveMode | juce::FileBrowserComponent::canSelectFiles | juce::FileBrowserComponent::warnAboutOverwriting,
            [this, slot] (const juce::FileChooser& c)
            {
                const auto f = c.getResult();
                if (f == juce::File()) return;
                last = f.getParentDirectory();
                zap.write (slot, f.withFileExtension ("wav"));
            });
    }

    /// A click in the page takes the keyboard. Hand it straight back, so the space bar still plays the project.
    void giveBackKeyboard()
    {
       #if JUCE_WINDOWS
        if (auto* peer = getPeer())
            if (auto top = ::GetAncestor ((HWND) peer->getNativeHandle(), GA_ROOT)) ::SetFocus (top);
       #endif
    }

    ZapProcessor& zap;
    std::unique_ptr<Web> web;
    std::unique_ptr<juce::FileChooser> chooser;
    static constexpr auto noWindow = "Zap is playing, but its window did not open.\n\nIt needs Microsoft's WebView2, which comes with Windows 11. Install \"WebView2 Runtime\" from Microsoft, then reopen this window.";
    const juce::uint32 opened = juce::Time::getMillisecondCounter();
    juce::String problem;
    bool ready = false, shownMulti = false;
    int shownSlot = 0, shownLoads = 0;
    uint32_t mine = 0, mineEnded = 0;
    std::array<std::array<float, controls>, engines> shown {};
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (ZapEditor)
};

juce::AudioProcessorEditor* ZapProcessor::createEditor() { return new ZapEditor (*this); }
