cmake_minimum_required(VERSION 3.22)
project(Zap VERSION 0.1.0 LANGUAGES C CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
# The runtime is linked in, so nobody needs a Visual C++ redistributable.
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")

set(ZAP_ENGINE "" CACHE FILEPATH "The built Blood engine: zap-engine.dll or zap-engine.so")

set(ZAP_PAGE "${CMAKE_CURRENT_SOURCE_DIR}/../ui/dist/zap.html" CACHE FILEPATH "The window, built by zap/ui/build.py")

include(FetchContent)
FetchContent_Declare(juce GIT_REPOSITORY https://github.com/juce-framework/JUCE.git GIT_TAG 8.0.15 GIT_SHALLOW ON)
FetchContent_MakeAvailable(juce)

# The manifest is made by running the finished plugin, which a cross build cannot do. Hosts manage without it.
if(CMAKE_CROSSCOMPILING)
    set(ZAP_MANIFEST FALSE)
else()
    set(ZAP_MANIFEST TRUE)
endif()

juce_add_plugin(Zap
    PRODUCT_NAME "Zap"
    COMPANY_NAME "Bloody Racket"
    BUNDLE_ID com.bloodyracket.zap
    PLUGIN_MANUFACTURER_CODE Brkt
    PLUGIN_CODE Zapp
    FORMATS VST3
    NEEDS_WEBVIEW2 TRUE
    VST3_AUTO_MANIFEST ${ZAP_MANIFEST}
    NEEDS_WEB_BROWSER TRUE
    IS_SYNTH TRUE
    NEEDS_MIDI_INPUT TRUE
    VST3_CATEGORIES Instrument Synth)
target_sources(Zap PRIVATE src/Processor.cpp src/Editor.cpp)
target_compile_definitions(Zap PUBLIC JUCE_WEB_BROWSER=1 JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0 JUCE_VST3_EMULATE_MIDI_CC_WITH_PARAMETERS=0)
juce_add_binary_data(ZapData SOURCES "${ZAP_PAGE}" "${CMAKE_CURRENT_SOURCE_DIR}/../ui/src/defaults.json")
target_link_libraries(Zap PRIVATE ZapData juce::juce_audio_utils PUBLIC juce::juce_recommended_config_flags juce::juce_recommended_lto_flags)

# Loads the finished VST3 the way a host does, plays it and checks the sound.
juce_add_console_app(zap_check PRODUCT_NAME "zap_check")
target_sources(zap_check PRIVATE src/Check.cpp)
target_compile_definitions(zap_check PRIVATE JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_PLUGINHOST_VST3=1 JUCE_MODAL_LOOPS_PERMITTED=1)
target_link_libraries(zap_check PRIVATE juce::juce_audio_processors juce::juce_audio_formats juce::juce_audio_utils juce::juce_recommended_config_flags)

# Many copies at once, pulled about from every side. ZAP_SANITIZE = address, thread or realtime (Clang 20) adds an
# instrument that catches bad memory, data races, or anything that could block the audio thread.
set(ZAP_SANITIZE "" CACHE STRING "Build zap_abuse with this sanitizer")
juce_add_console_app(zap_abuse PRODUCT_NAME "zap_abuse" NEEDS_WEBVIEW2 TRUE NEEDS_WEB_BROWSER TRUE)
target_sources(zap_abuse PRIVATE src/Abuse.cpp src/Processor.cpp src/Editor.cpp)
target_compile_definitions(zap_abuse PRIVATE JUCE_WEB_BROWSER=1 JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1 JUCE_USE_CURL=0 JUCE_MODAL_LOOPS_PERMITTED=1)
target_link_libraries(zap_abuse PRIVATE ZapData juce::juce_audio_utils juce::juce_recommended_config_flags)
if(ZAP_SANITIZE)
    target_compile_options(zap_abuse PRIVATE -fsanitize=${ZAP_SANITIZE} -g -O1 -fno-omit-frame-pointer)
    target_link_options(zap_abuse PRIVATE -fsanitize=${ZAP_SANITIZE})
endif()
if(ZAP_ENGINE)
    add_custom_command(TARGET zap_abuse POST_BUILD
        COMMAND ${CMAKE_COMMAND} -E copy_if_different "${ZAP_ENGINE}" "$<TARGET_FILE_DIR:zap_abuse>")
endif()

# The engine sits beside the plugin inside the .vst3 folder.
if(ZAP_ENGINE)
    add_custom_command(TARGET Zap_VST3 POST_BUILD
        COMMAND ${CMAKE_COMMAND} -E copy_if_different "${ZAP_ENGINE}" "$<TARGET_FILE_DIR:Zap_VST3>")
endif()
