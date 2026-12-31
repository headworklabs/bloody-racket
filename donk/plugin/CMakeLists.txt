cmake_minimum_required(VERSION 3.22)
project(Donk VERSION 0.3.0 LANGUAGES C CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
# The runtime is linked in, so nobody needs a Visual C++ redistributable.
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")

set(DONK_ENGINE "" CACHE FILEPATH "The built Blood engine: donk-engine.dll or donk-engine.so")

set(DONK_PAGE "${CMAKE_CURRENT_SOURCE_DIR}/../ui/dist/donk.html" CACHE FILEPATH "The window, built by donk/ui/build.py")

include(FetchContent)
FetchContent_Declare(juce GIT_REPOSITORY https://github.com/juce-framework/JUCE.git GIT_TAG 8.0.15 GIT_SHALLOW ON)
FetchContent_MakeAvailable(juce)

# The manifest is made by running the finished plugin, which a cross build cannot do. Hosts manage without it.
if(CMAKE_CROSSCOMPILING)
    set(DONK_MANIFEST FALSE)
else()
    set(DONK_MANIFEST TRUE)
endif()

juce_add_plugin(Donk
    PRODUCT_NAME "Donk"
    COMPANY_NAME "Bloody Racket"
    BUNDLE_ID com.bloodyracket.donk
    PLUGIN_MANUFACTURER_CODE Brkt
    PLUGIN_CODE Donk
    FORMATS VST3
    NEEDS_WEBVIEW2 TRUE
    VST3_AUTO_MANIFEST ${DONK_MANIFEST}
    NEEDS_WEB_BROWSER TRUE
    IS_SYNTH TRUE
    NEEDS_MIDI_INPUT TRUE
    VST3_CATEGORIES Instrument Drum Synth)
target_sources(Donk PRIVATE src/Processor.cpp src/Editor.cpp)
target_compile_definitions(Donk PUBLIC JUCE_WEB_BROWSER=1 JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0 JUCE_VST3_EMULATE_MIDI_CC_WITH_PARAMETERS=0)
juce_add_binary_data(DonkData SOURCES "${DONK_PAGE}" "${CMAKE_CURRENT_SOURCE_DIR}/../ui/src/defaults.json")
target_link_libraries(Donk PRIVATE DonkData juce::juce_audio_utils PUBLIC juce::juce_recommended_config_flags juce::juce_recommended_lto_flags)

# Loads the finished VST3 the way a host does, plays it and checks the sound.
juce_add_console_app(donk_check PRODUCT_NAME "donk_check")
target_sources(donk_check PRIVATE src/Check.cpp)
target_compile_definitions(donk_check PRIVATE JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_PLUGINHOST_VST3=1 JUCE_MODAL_LOOPS_PERMITTED=1)
target_link_libraries(donk_check PRIVATE juce::juce_audio_processors juce::juce_audio_formats juce::juce_audio_utils juce::juce_recommended_config_flags)

# Many copies at once, pulled about from every side. DONK_SANITIZE = address, thread or realtime (Clang 20) adds an
# instrument that catches bad memory, data races, or anything that could block the audio thread.
set(DONK_SANITIZE "" CACHE STRING "Build donk_abuse with this sanitizer")
juce_add_console_app(donk_abuse PRODUCT_NAME "donk_abuse" NEEDS_WEBVIEW2 TRUE NEEDS_WEB_BROWSER TRUE)
target_sources(donk_abuse PRIVATE src/Abuse.cpp src/Processor.cpp src/Editor.cpp)
target_compile_definitions(donk_abuse PRIVATE JUCE_WEB_BROWSER=1 JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1 JUCE_USE_CURL=0 JUCE_MODAL_LOOPS_PERMITTED=1)
target_link_libraries(donk_abuse PRIVATE DonkData juce::juce_audio_utils juce::juce_recommended_config_flags)
if(DONK_SANITIZE)
    target_compile_options(donk_abuse PRIVATE -fsanitize=${DONK_SANITIZE} -g -O1 -fno-omit-frame-pointer)
    target_link_options(donk_abuse PRIVATE -fsanitize=${DONK_SANITIZE})
endif()
if(DONK_ENGINE)
    add_custom_command(TARGET donk_abuse POST_BUILD
        COMMAND ${CMAKE_COMMAND} -E copy_if_different "${DONK_ENGINE}" "$<TARGET_FILE_DIR:donk_abuse>")
endif()

# The engine sits beside the plugin inside the .vst3 folder.
if(DONK_ENGINE)
    add_custom_command(TARGET Donk_VST3 POST_BUILD
        COMMAND ${CMAKE_COMMAND} -E copy_if_different "${DONK_ENGINE}" "$<TARGET_FILE_DIR:Donk_VST3>")
endif()
