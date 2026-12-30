#pragma once
#include <juce_core/juce_core.h>

/// The Blood engine, loaded from the file beside the plugin.
struct EngineLib
{
    using Close  = void (*) (uint64_t);
    using Open   = uint64_t (*) (float);
    using Render = uint32_t (*) (uint64_t, float, float*, size_t);
    using Strike = uint32_t (*) (uint64_t, uint32_t, uint32_t, uint32_t, float, uint32_t, float, const float*, size_t, float);
    using Hit    = uint32_t (*) (uint32_t, uint32_t, uint32_t, float, uint32_t, float, const float*, size_t, float, float, float*, size_t);
    using Knobs  = uint32_t (*) (uint32_t, uint32_t, uint32_t, float, uint32_t, float, const float*, size_t, const float*, size_t, float*, size_t);
    using Style  = uint32_t (*) (uint32_t);

    Open open {}; Close close {}; Render render {}; Strike strike {}; Hit hit {}; Knobs knobs {}; Style hatStyle {}, tonalKind {};

    EngineLib()
    {
       #if JUCE_WINDOWS
        const auto name = "donk-engine.dll";
       #else
        const auto name = "donk-engine.so";
       #endif
        file = juce::File::getSpecialLocation (juce::File::currentExecutableFile).getSiblingFile (name);
        if (! lib.open (file.getFullPathName())) return;
        open      = (Open)   lib.getFunction ("donk_open");
        close     = (Close)  lib.getFunction ("donk_close");
        render    = (Render) lib.getFunction ("donk_render");
        strike    = (Strike) lib.getFunction ("donk_strike");
        hit       = (Hit)    lib.getFunction ("donk_hit");
        knobs     = (Knobs)  lib.getFunction ("donk_knobs");
        hatStyle  = (Style)  lib.getFunction ("donk_hat_style");
        tonalKind = (Style)  lib.getFunction ("donk_tonal_kind");
    }

    bool ok() const { return open && close && render && strike && hit && knobs && hatStyle && tonalKind; }

    juce::File file;
    juce::DynamicLibrary lib;
};
