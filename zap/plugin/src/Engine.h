#pragma once
#include <juce_core/juce_core.h>

/// The Blood engine, loaded from the file beside the plugin.
struct EngineLib
{
    using Open    = uint64_t (*) (float);
    using Close   = void (*) (uint64_t);
    using Quiet   = void (*) (uint64_t);
    using Release = void (*) (uint64_t, uint32_t, float);
    using Render  = uint32_t (*) (uint64_t, uint32_t, float, float, float*, size_t);
    using Strike  = uint32_t (*) (uint64_t, uint32_t, uint32_t, uint32_t, uint32_t, uint32_t, float, const float*, size_t, const float*, size_t, float, float, uint32_t, const float*, size_t);
    using Hit     = uint32_t (*) (uint32_t, uint32_t, uint32_t, uint32_t, float, const float*, size_t, const float*, size_t, float, float, float, uint32_t, float*, size_t);
    using Measure = uint32_t (*) (uint32_t, uint32_t, uint32_t, uint32_t, const float*, size_t, const float*, size_t, float, uint32_t, uint32_t, float*, size_t);

    Open open {}; Close close {}; Quiet quiet {}; Release release {}; Render render {}; Strike strike {}; Hit hit {}; Measure measure {};

    EngineLib()
    {
       #if JUCE_WINDOWS
        const auto name = "zap-engine.dll";
       #else
        const auto name = "zap-engine.so";
       #endif
        file = juce::File::getSpecialLocation (juce::File::currentExecutableFile).getSiblingFile (name);
        // Never closed on purpose. Blood 0.0.28 registers a per-thread clean-up on Windows and does not take it
        // back when it unloads, so the next thread to end would jump into freed memory and take the DAW with it.
        static auto& lib = *new juce::DynamicLibrary();
        if (lib.getNativeHandle() == nullptr && ! lib.open (file.getFullPathName())) return;
        open    = (Open)    lib.getFunction ("zap_rack_open");
        close   = (Close)   lib.getFunction ("zap_rack_close");
        quiet   = (Quiet)   lib.getFunction ("zap_rack_quiet");
        release = (Release) lib.getFunction ("zap_rack_release");
        render  = (Render)  lib.getFunction ("zap_rack_render");
        strike  = (Strike)  lib.getFunction ("zap_rack_strike");
        hit     = (Hit)     lib.getFunction ("zap_hit");
        measure = (Measure) lib.getFunction ("zap_measure");
    }

    bool ok() const { return open && close && quiet && release && render && strike && hit && measure; }

    juce::File file;
};
