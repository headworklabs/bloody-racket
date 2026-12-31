// Written by lab/tables.js from ui/src/engine.js: change it there.
#pragma once

struct Dial { const char* name; const char* unit; float lo, hi; int kind; };   // kind: 0 even, 1 by ear, 2 whole numbers

inline constexpr const char* engineNames[6] { "Zap", "Zip", "Laser", "Chirp", "Beep", "Arp" };
inline constexpr Dial dialsOf[6][8] {
    { { "Tune", "note", 29.0f, 77.0f, 2 }, { "Reach", "oct", 1.0f, 7.0f, 0 }, { "Curve", "curve", -1.0f, 1.0f, 0 }, { "Length", "ms", 20.0f, 450.0f, 1 }, { "Bite", "%", 0.0f, 100.0f, 0 }, { "Clang", "%", 0.0f, 100.0f, 0 }, { "Fizz", "%", 0.0f, 100.0f, 0 }, { "Dirt", "%", 0.0f, 100.0f, 0 } },
    { { "Tune", "note", 77.0f, 122.0f, 2 }, { "Reach", "oct", 0.5f, 5.5f, 0 }, { "Curve", "curve", -1.0f, 1.0f, 0 }, { "Length", "ms", 30.0f, 500.0f, 1 }, { "Bite", "%", 0.0f, 100.0f, 0 }, { "Clang", "%", 0.0f, 100.0f, 0 }, { "Fizz", "%", 0.0f, 100.0f, 0 }, { "Dirt", "%", 0.0f, 100.0f, 0 } },
    { { "Tune", "note", 41.0f, 89.0f, 2 }, { "Reach", "oct", 0.3f, 5.0f, 0 }, { "Repeat", "Hz", 3.0f, 30.0f, 1 }, { "Length", "ms", 150.0f, 1200.0f, 1 }, { "Bite", "%", 0.0f, 100.0f, 0 }, { "Clang", "%", 0.0f, 100.0f, 0 }, { "Fizz", "%", 0.0f, 100.0f, 0 }, { "Dirt", "%", 0.0f, 100.0f, 0 } },
    { { "Tune", "note", 77.0f, 101.0f, 2 }, { "Slide", "st", -12.0f, 12.0f, 0 }, { "Curve", "curve", -1.0f, 1.0f, 0 }, { "Length", "ms", 20.0f, 250.0f, 1 }, { "Bite", "%", 0.0f, 100.0f, 0 }, { "Clang", "%", 0.0f, 100.0f, 0 }, { "Fizz", "%", 0.0f, 100.0f, 0 }, { "Dirt", "%", 0.0f, 100.0f, 0 } },
    { { "Tune", "note", 65.0f, 89.0f, 2 }, { "Pulses", "", 1.0f, 5.0f, 2 }, { "Fade", "%", 0.0f, 100.0f, 0 }, { "Length", "ms", 15.0f, 500.0f, 1 }, { "Bite", "%", 0.0f, 100.0f, 0 }, { "Clang", "%", 0.0f, 100.0f, 0 }, { "Fizz", "%", 0.0f, 100.0f, 0 }, { "Dirt", "%", 0.0f, 100.0f, 0 } },
    { { "Tune", "note", 53.0f, 77.0f, 2 }, { "Reach", "st", 1.0f, 48.0f, 2 }, { "Steps", "", 2.0f, 10.0f, 2 }, { "Length", "ms", 40.0f, 800.0f, 1 }, { "Bite", "%", 0.0f, 100.0f, 0 }, { "Clang", "%", 0.0f, 100.0f, 0 }, { "Rise", "%", 0.0f, 100.0f, 0 }, { "Dirt", "%", 0.0f, 100.0f, 0 } },
};
