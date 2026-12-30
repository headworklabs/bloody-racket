#pragma once
#include <juce_core/juce_core.h>

/// The Blood engine, loaded from the file beside the plugin.
struct EngineLib
{
    using Open   = uint64_t (*) (float);
    using Close  = void (*) (uint64_t);
    using Quiet  = void (*) (uint64_t);
    using Render = uint32_t (*) (uint64_t, uint32_t, float, float, float*, size_t);
    using Strike = uint32_t (*) (uint64_t, uint32_t, uint32_t, uint32_t, uint32_t, float, const float*, size_t, const float*, size_t, float, float);
    using Hit    = uint32_t (*) (uint32_t, uint32_t, uint32_t, float, const float*, size_t, const float*, size_t, float, float, float*, size_t);
    using Knobs  = uint32_t (*) (uint32_t, uint32_t, uint32_t, float, const float*, size_t, const float*, size_t, float*, size_t);

    Open open {}; Close close {}; Quiet quiet {}; Render render {}; Strike strike {}; Hit hit {}; Knobs knobs {};

    EngineLib()
    {
       #if JUCE_WINDOWS
        const auto name = "donk-engine.dll";
       #else
        const auto name = "donk-engine.so";
       #endif
        file = juce::File::getSpecialLocation (juce::File::currentExecutableFile).getSiblingFile (name);
        // Never closed on purpose. Blood 0.0.28 registers a per-thread clean-up on Windows and does not take it
        // back when it unloads, so the next thread to end would jump into freed memory and take the DAW with it.
        static auto& lib = *new juce::DynamicLibrary();
        if (lib.getNativeHandle() == nullptr && ! lib.open (file.getFullPathName())) return;
        open   = (Open)   lib.getFunction ("donk_kit_open");
        close  = (Close)  lib.getFunction ("donk_kit_close");
        quiet  = (Quiet)  lib.getFunction ("donk_kit_quiet");
        render = (Render) lib.getFunction ("donk_kit_render");
        strike = (Strike) lib.getFunction ("donk_kit_strike");
        hit    = (Hit)    lib.getFunction ("donk_grown_hit");
        knobs  = (Knobs)  lib.getFunction ("donk_grown_knobs");
    }

    bool ok() const { return open && close && quiet && render && strike && hit && knobs; }

    juce::File file;
};
