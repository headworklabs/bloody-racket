#include "Processor.h"

namespace
{
    const juce::Colour red { 0xffe8391d }, ink { 0xff160d0b }, bone { 0xfff6ecdc }, dim { 0xffb82510 };

    juce::Font face (float size, bool heavy = false) { return juce::Font (juce::FontOptions (size, heavy ? juce::Font::bold : juce::Font::plain)); }

    struct Look : juce::LookAndFeel_V4
    {
        Look()
        {
            setColour (juce::ComboBox::backgroundColourId, ink); setColour (juce::ComboBox::textColourId, bone); setColour (juce::ComboBox::arrowColourId, bone); setColour (juce::ComboBox::outlineColourId, ink);
            setColour (juce::PopupMenu::backgroundColourId, ink); setColour (juce::PopupMenu::textColourId, bone); setColour (juce::PopupMenu::highlightedBackgroundColourId, red); setColour (juce::PopupMenu::highlightedTextColourId, ink);
        }
        void drawButtonBackground (juce::Graphics& g, juce::Button& b, const juce::Colour&, bool, bool down) override
        {
            auto r = b.getLocalBounds().toFloat().reduced (1.0f).translated (0, down ? 1.0f : 0.0f);
            const bool filled = b.getToggleState() || b.getComponentID() == "main";
            g.setColour (ink.withMultipliedAlpha (b.isEnabled() ? 1.0f : 0.35f));
            if (filled) g.fillRoundedRectangle (r, 7.0f); else g.drawRoundedRectangle (r.reduced (0.5f), 7.0f, 2.0f);
        }
        void drawButtonText (juce::Graphics& g, juce::TextButton& b, bool, bool) override
        {
            const bool filled = b.getToggleState() || b.getComponentID() == "main";
            g.setColour ((filled ? bone : ink).withMultipliedAlpha (b.isEnabled() ? 1.0f : 0.4f));
            g.setFont (face (15.0f, true));
            g.drawFittedText (b.getButtonText(), b.getLocalBounds().reduced (3, 0), juce::Justification::centred, 1);
        }
        void drawLinearSlider (juce::Graphics& g, int x, int y, int w, int h, float pos, float, float, juce::Slider::SliderStyle, juce::Slider& s) override
        {
            const auto cy = (float) y + (float) h * 0.5f;
            g.setColour (ink);
            g.fillRoundedRectangle ((float) x, cy - 3.0f, (float) w, 6.0f, 3.0f);
            // The tick is where the last roll put this knob.
            if (s.getProperties().contains ("home"))
                g.fillRect ((float) x + (float) w * (float) s.getProperties()["home"] - 1.0f, cy + 5.0f, 2.5f, 7.0f);
            g.fillEllipse (pos - 10.0f, cy - 10.0f, 20.0f, 20.0f);
            g.setColour (bone);
            g.fillEllipse (pos - 7.5f, cy - 7.5f, 15.0f, 15.0f);
        }
        int getSliderThumbRadius (juce::Slider&) override { return 10; }
    };

    struct Padlock : juce::Button
    {
        Padlock() : juce::Button ("Lock") { setClickingTogglesState (true); setTooltip ("Locked knobs don't move when you Roll or Mutate"); }
        void paintButton (juce::Graphics& g, bool, bool) override
        {
            auto r = getLocalBounds().toFloat().reduced (1.5f);
            const bool on = getToggleState();
            g.setColour (ink);
            if (on) g.fillRoundedRectangle (r, 6.0f); else g.drawRoundedRectangle (r, 6.0f, 2.0f);
            g.setColour (on ? bone : ink);
            const auto c = r.getCentre();
            g.fillRoundedRectangle (c.x - 6, c.y - 1, 12, 9, 1.5f);
            juce::Path p;
            p.startNewSubPath (c.x - 3.8f, c.y - 1); p.lineTo (c.x - 3.8f, c.y - 4);
            p.addCentredArc (c.x, c.y - 4, 3.8f, 3.8f, 0, -juce::MathConstants<float>::halfPi, juce::MathConstants<float>::halfPi);
            if (on) p.lineTo (c.x + 3.8f, c.y - 1);
            g.strokePath (p, juce::PathStrokeType (1.9f));
        }
    };

    struct Knob : juce::Slider
    {
        std::function<void()> toHome;
        void mouseDoubleClick (const juce::MouseEvent&) override { if (toHome) toHome(); }
    };
}

/// The hit drawn round a drum. Click to hear it, drag it out as a WAV.
class Pad : public juce::Component
{
public:
    explicit Pad (DonkProcessor& d) : donk (d) { setMouseCursor (juce::MouseCursor::PointingHandCursor); }

    void paint (juce::Graphics& g) override
    {
        auto r = getLocalBounds().toFloat().reduced (4.0f).withTrimmedBottom (8.0f);
        const auto size = juce::jmin (r.getWidth(), r.getHeight());
        r = r.withSizeKeepingCentre (size, size);
        g.setColour (dim); g.fillEllipse (r.translated (0, 8));
        g.setColour (bone); g.fillEllipse (r.translated (0, down ? 4.0f : 0.0f));
        const auto c = r.getCentre().translated (0, down ? 4.0f : 0.0f);
        const auto& w = donk.wave;
        if (! w.empty())
        {
            const int lines = 720; const auto span = juce::jmax (w.size(), (size_t) 5300);
            const auto base = size * 0.33f, tall = size * 0.145f;
            juce::Path p;
            for (int i = 0; i < lines; ++i)
            {
                const auto from = span * (size_t) i / lines, to = span * (size_t) (i + 1) / lines;
                float lo = 0, hi = 0;
                for (auto j = from; j < to && j < w.size(); ++j) { lo = juce::jmin (lo, w[j]); hi = juce::jmax (hi, w[j]); }
                const auto a = (float) i / lines * juce::MathConstants<float>::twoPi;
                p.startNewSubPath (c.getPointOnCircumference (base + lo * tall - 0.6f, a));
                p.lineTo (c.getPointOnCircumference (base + hi * tall + 0.6f, a));
            }
            g.setColour (ink); g.strokePath (p, juce::PathStrokeType (1.3f));
        }
        auto text = juce::Rectangle<float> (size * 0.56f, 50).withCentre (c);
        g.setColour (ink); g.setFont (face (22.0f, true));
        g.drawFittedText (name, text.removeFromTop (28).toNearestInt(), juce::Justification::centred, 1);
        g.setFont (face (14.0f)); g.drawFittedText (about, text.toNearestInt(), juce::Justification::centred, 1);
    }

    void mouseDown (const juce::MouseEvent&) override { down = true; dragged = false; donk.audition(); repaint(); }
    void mouseUp (const juce::MouseEvent&) override { down = false; repaint(); }
    void mouseDrag (const juce::MouseEvent& e) override
    {
        if (dragged || e.getDistanceFromDragStart() < 12 || donk.wave.empty()) return;
        dragged = true;
        const auto file = juce::File::getSpecialLocation (juce::File::tempDirectory).getChildFile ("Donk").getChildFile (juce::File::createLegalFileName (name + " " + about.replace (",", "")) + ".wav");
        file.getParentDirectory().createDirectory(); file.deleteFile();
        juce::AudioBuffer<float> b (1, (int) donk.wave.size());
        b.copyFrom (0, 0, donk.wave.data(), (int) donk.wave.size());
        bool written = false;
        if (auto stream = file.createOutputStream())
        {
            juce::WavAudioFormat format;
            if (std::unique_ptr<juce::AudioFormatWriter> writer { format.createWriterFor (stream.get(), 44100.0, 1, 24, {}, 0) })
            {
                stream.release();
                written = writer->writeFromAudioSampleBuffer (b, 0, b.getNumSamples());
            }
        }
        if (written) juce::DragAndDropContainer::performExternalDragDropOfFiles ({ file.getFullPathName() }, false, this);
        down = false; repaint();
    }

    juce::String name, about;

private:
    DonkProcessor& donk;
    bool down = false, dragged = false;
};

class DonkEditor : public juce::AudioProcessorEditor, private juce::Timer
{
public:
    explicit DonkEditor (DonkProcessor& d) : AudioProcessorEditor (d), donk (d), pad (d)
    {
        setLookAndFeel (&look);
        addAndMakeVisible (pad);
        for (int i = 0; i < 7; ++i)
        {
            auto& b = types[(size_t) i];
            b.setButtonText (names::types[i]); b.onClick = [this, i] { donk.chooseType (i); sync(); };
            addAndMakeVisible (b);
        }
        for (auto* b : { &roll, &mutate }) b->setComponentID ("main");
        roll.onClick = [this] { donk.roll(); sync(); };
        mutate.onClick = [this] { donk.mutate(); sync(); };
        undo.onClick = [this] { donk.undo(); sync(); };
        home.onClick = [this] { donk.asRolled(); sync(); };
        for (auto* b : { &roll, &mutate, &undo, &home }) addAndMakeVisible (*b);
        style.onChange = [this] { if (style.getSelectedId() > 0) { donk.chooseStyle (style.getSelectedId() - 1); sync(); } };
        addAndMakeVisible (style);

        for (int i = 0; i < 8; ++i)
        {
            auto& k = knobs[(size_t) i];
            setUp (k.slider);
            k.slider.onDragStart = [this] { donk.remember(); };
            k.slider.onDragEnd = [this] { donk.audition(); };
            k.slider.toHome = [this, i] { if (auto* p = donk.params.getParameter (names::knobs[i].toLowerCase())) { donk.remember(); p->setValueNotifyingHost (donk.natural (donk.sound())[(size_t) i]); donk.audition(); } };
            k.link = std::make_unique<juce::SliderParameterAttachment> (*donk.params.getParameter (names::knobs[i].toLowerCase()), k.slider);
            k.lock.setToggleState (donk.locks[(size_t) i], juce::dontSendNotification);
            k.lock.onClick = [this, i] { donk.locks[(size_t) i] = knobs[(size_t) i].lock.getToggleState(); };
            addAndMakeVisible (k.slider); addAndMakeVisible (k.lock);
        }
        setUp (amount); setUp (volume);
        amountLink = std::make_unique<juce::SliderParameterAttachment> (*donk.params.getParameter ("amount"), amount);
        volumeLink = std::make_unique<juce::SliderParameterAttachment> (*donk.params.getParameter ("volume"), volume);
        addAndMakeVisible (amount); addAndMakeVisible (volume);
        setSize (820, 500);
        sync();
        startTimerHz (20);
    }

    ~DonkEditor() override { setLookAndFeel (nullptr); }

    void paint (juce::Graphics& g) override
    {
        g.fillAll (red);
        g.setColour (ink);
        g.setFont (face (38.0f, true)); g.drawText ("Donk", 22, 10, 200, 44, juce::Justification::centredLeft);
        if (! donk.lib.ok())
        {
            g.setFont (face (17.0f, true));
            g.drawFittedText ("Donk can't find its sound engine. This file should sit beside the plugin:\n" + donk.lib.file.getFullPathName(), getLocalBounds().reduced (60), juce::Justification::centred, 6);
            return;
        }
        for (int i = 0; i < 8; ++i)
        {
            const auto r = knobs[(size_t) i].label;
            g.setFont (face (15.0f, true)); g.drawText (names::knobs[i], r, juce::Justification::centredLeft);
            g.setFont (face (15.0f)); g.drawText (say[(size_t) i], r, juce::Justification::centredRight);
        }
        g.setFont (face (14.0f, true));
        g.drawText ("Mutate amount", amountLabel, juce::Justification::centredLeft); g.drawText ("Volume", volumeLabel, juce::Justification::centredLeft);
        g.setFont (face (14.0f));
        g.drawText (juce::String (juce::roundToInt (amount.getValue() * 100)) + "%", amountLabel, juce::Justification::centredRight);
        g.drawText (juce::String (volume.getValue(), 1) + " dB", volumeLabel, juce::Justification::centredRight);
    }

    void resized() override
    {
        auto r = getLocalBounds().reduced (22, 14);
        auto top = r.removeFromTop (38); top.removeFromLeft (130);
        for (int i = 0; i < 7; ++i) types[(size_t) i].setBounds (top.removeFromLeft (top.getWidth() / (7 - i)).reduced (3, 2));
        r.removeFromTop (12);
        auto left = r.removeFromLeft (350); r.removeFromLeft (28);
        auto bottom = left.removeFromBottom (92);
        pad.setBounds (left);
        auto row = bottom.removeFromTop (42);
        roll.setBounds (row.removeFromLeft (112).reduced (2)); mutate.setBounds (row.removeFromLeft (124).reduced (2)); undo.setBounds (row.reduced (2));
        bottom.removeFromTop (6);
        style.setBounds (bottom.removeFromTop (38).reduced (2));

        auto foot = r.removeFromBottom (92);
        const auto rowH = r.getHeight() / 4, colW = (r.getWidth() - 20) / 2;
        for (int i = 0; i < 8; ++i)
        {
            auto cell = juce::Rectangle<int> (r.getX() + (i % 2) * (colW + 20), r.getY() + (i / 2) * rowH, colW, rowH - 10);
            auto& k = knobs[(size_t) i];
            k.lock.setBounds (cell.removeFromRight (32).withSizeKeepingCentre (30, 44)); cell.removeFromRight (8);
            k.label = cell.removeFromTop (22); k.slider.setBounds (cell.removeFromTop (30));
        }
        home.setBounds (foot.removeFromBottom (38).reduced (2));
        auto a = foot.removeFromLeft (colW); foot.removeFromLeft (20);
        amountLabel = a.removeFromTop (20); amount.setBounds (a.removeFromTop (28));
        volumeLabel = foot.removeFromTop (20); volume.setBounds (foot.removeFromTop (28));
    }

private:
    static void setUp (juce::Slider& s) { s.setSliderStyle (juce::Slider::LinearHorizontal); s.setTextBoxStyle (juce::Slider::NoTextBox, false, 0, 0); }

    static juce::String time (float ms) { return ms >= 1000 ? juce::String (ms / 1000, 2) + " s" : ms >= 10 ? juce::String (juce::roundToInt (ms)) + " ms" : juce::String (ms, 1) + " ms"; }

    /// Ableton's octaves: C3 is note 60.
    static juce::String noteName (int n) { static const char* const names[] { "C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B" }; return juce::String (names[((n % 12) + 12) % 12]) + juce::String (n / 12 - 2); }

    void sync()
    {
        const auto t = donk.typeIndex();
        for (int i = 0; i < 7; ++i) types[(size_t) i].setToggleState (i == t, juce::dontSendNotification);
        if (t != listed)
        {
            listed = t; style.clear (juce::dontSendNotification);
            int id = 1; for (auto& s : names::styles (names::kindOf[t])) style.addItem (s.name, id++);
        }
        style.setSelectedId (donk.menuIndex() + 1, juce::dontSendNotification);
        for (int i = 0; i < 8; ++i) knobs[(size_t) i].lock.setToggleState (donk.locks[(size_t) i], juce::dontSendNotification);
        seen = -1;
    }

    void timerCallback() override
    {
        const auto s = donk.sound();
        if (donk.typeIndex() != listed || ! (s == last)) { last = s; sync(); }
        if (seen == donk.waveVersion && amount.getValue() == shownAmount && volume.getValue() == shownVolume) return;
        seen = donk.waveVersion; shownAmount = amount.getValue(); shownVolume = volume.getValue();
        const auto o = donk.readout(); const auto n = donk.natural (s);
        int note = juce::roundToInt (donk.noteFor (s.kind) + o[8]) + (s.kind == 2 || s.kind == 3 ? 12 : 0);
        if (o[16] > 0) note = juce::roundToInt (69 + 12 * std::log2 (o[16] / 440.0f));
        const auto tune = s.kind == 4 || s.kind == 5 ? noteName (note).trimCharactersAtEnd ("-0123456789") : noteName (note);
        say = { tune, juce::String (juce::roundToInt (o[9])) + " st", time (o[10]), juce::String (juce::roundToInt (o[11])), juce::String (juce::roundToInt (o[12])), juce::String (juce::roundToInt (o[13])), juce::String (juce::roundToInt (o[14])), time (o[15]) };
        for (size_t i = 0; i < 8; ++i) knobs[i].slider.getProperties().set ("home", n[i]);
        pad.name = donk.title(); pad.about = styleName (s) + tune;
        repaint();
    }

    juce::String styleName (const Sound& s) const
    {
        for (auto& st : names::styles (s.kind))
            if (st.style == s.style && st.sub != -2 && ((s.kind == 5 && st.sub >= 0 && (int) donk.lib.hatStyle (s.seed) == st.sub)
                                                        || (s.kind == 3 && s.style == 5 && (int) donk.lib.tonalKind (s.seed) == st.sub)
                                                        || (st.sub == -1 && s.style != names::freeRoll)))
                return juce::String (st.name).replace (": ", " ") + ", ";
        return {};
    }

    DonkProcessor& donk;
    Look look;
    Pad pad;
    std::array<juce::TextButton, 7> types;
    juce::TextButton roll { "Roll" }, mutate { "Mutate" }, undo { "Undo" }, home { "Back to how it was rolled" };
    juce::ComboBox style;
    struct Row { Knob slider; Padlock lock; juce::Rectangle<int> label; std::unique_ptr<juce::SliderParameterAttachment> link; };
    std::array<Row, 8> knobs;
    juce::Slider amount, volume;
    juce::Rectangle<int> amountLabel, volumeLabel;
    std::unique_ptr<juce::SliderParameterAttachment> amountLink, volumeLink;
    std::array<juce::String, 8> say;
    juce::TooltipWindow tips { this };
    Sound last;
    int listed = -1, seen = -1;
    double shownAmount = -1, shownVolume = -100;
    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (DonkEditor)
};

juce::AudioProcessorEditor* DonkProcessor::createEditor() { return new DonkEditor (*this); }
