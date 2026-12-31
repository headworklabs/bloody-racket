#include <windows.h>
#include <stdio.h>
static HMODULE lib;
static HANDLE called, unloaded;
static DWORD WINAPI worker(void *arg) {
  unsigned (*sum)(unsigned) = (unsigned (*)(unsigned))GetProcAddress(lib, "repro_sum");
  printf("sum = %u\n", sum(10)); fflush(stdout);
  SetEvent(called);
  WaitForSingleObject(unloaded, INFINITE);
  return 0;
}
int main(void) {
  lib = LoadLibraryA("repro.dll");
  if (!lib) { printf("load failed: %lu\n", GetLastError()); return 1; }
  called = CreateEventA(0, 0, 0, 0); unloaded = CreateEventA(0, 0, 0, 0);
  HANDLE t = CreateThread(0, 0, worker, 0, 0, 0);
  WaitForSingleObject(called, INFINITE);
  FreeLibrary(lib);
  printf("still loaded after FreeLibrary: %s\n", GetModuleHandleA("repro.dll") ? "yes" : "no"); fflush(stdout);
  SetEvent(unloaded);
  WaitForSingleObject(t, INFINITE);
  printf("worker ended cleanly\n");
  return 0;
}
