// Tests of readings.h on a computer:
//   c++ -std=c++17 -Wall -Wextra -o /tmp/readings_test tests/readings_test.cpp && /tmp/readings_test
#include "../readings.h"

#include <cstring>
#include <iostream>
#include <string>

static int failures = 0;

static void check(bool ok, const std::string &what) {
  if (!ok) {
    std::cerr << "FAIL: " << what << "\n";
    failures++;
  }
}

static std::string fmt(const leoiot::Reading &r, bool with_time, size_t size = 128) {
  char buf[128];
  size_t n = leoiot::format_reading(buf, size, r, with_time);
  return n == 0 ? std::string() : std::string(buf, n);
}

static leoiot::Reading at(uint32_t t_s) { return {t_s, 800.0f, 22.0f, 45.0f}; }

int main() {
  // format_reading
  check(fmt({1795507200, 868.4f, 22.44f, 47.06f}, true) ==
            "{\"t\":1795507200000,\"co2\":868,\"temperature\":22.4,\"humidity\":47.1}",
        "full reading with time");
  check(fmt({1795507200, 868.0f, 22.4f, 47.0f}, false) == "{\"co2\":868,\"temperature\":22.4,\"humidity\":47.0}",
        "reading without time");
  check(fmt({1795507200, NAN, 22.4f, NAN}, true) == "{\"t\":1795507200000,\"temperature\":22.4}",
        "missing quantities are left out");
  check(fmt({1795507200, NAN, NAN, NAN}, true).empty(), "no quantity gives no message");
  check(fmt({1795507200, 868.0f, 22.4f, 47.0f}, true, 20).empty(), "too small a buffer gives no message");
  check(fmt({0, -3.0f, -0.04f, 0.0f}, false) == "{\"co2\":-3,\"temperature\":-0.0,\"humidity\":0.0}",
        "values are passed on as measured (the collector drops invalid ones)");

  // Latest
  leoiot::Latest l;
  check(std::isnan(l.get(1000, 25000)), "no value yet");
  l.set(868.0f, 1000);
  check(l.get(26000, 25000) == 868.0f, "value within max age");
  check(std::isnan(l.get(26001, 25000)), "stale value");
  l.set(870.0f, 4294967000u);
  check(l.get(500, 25000) == 870.0f, "millis() wrapping around");

  // ReadingRing: live, connected
  {
    leoiot::ReadingRing<5> ring;
    ring.push(at(10));
    check(ring.unsent() == 1 && ring.next().t_s == 10, "new reading is unsent");
    ring.mark_sent();
    check(ring.unsent() == 0 && ring.size() == 1, "sent reading stays kept");
  }
  // Dropout: readings queue up and go oldest first, new ones after them
  {
    leoiot::ReadingRing<5> ring;
    for (uint32_t t = 10; t <= 40; t += 10)
      ring.push(at(t));
    check(ring.unsent() == 4 && ring.next().t_s == 10, "backlog starts with the oldest");
    ring.mark_sent();
    ring.push(at(50));
    check(ring.next().t_s == 20, "new reading queues behind the backlog");
    ring.mark_sent();
    ring.mark_sent();
    ring.mark_sent();
    check(ring.next().t_s == 50 && ring.unsent() == 1, "newest last");
  }
  // Full: the oldest is dropped, sent or not
  {
    leoiot::ReadingRing<3> ring;
    for (uint32_t t = 10; t <= 50; t += 10)
      ring.push(at(t));
    check(ring.size() == 3 && ring.unsent() == 3 && ring.next().t_s == 30, "oldest unsent readings dropped");
    ring.mark_sent();
    ring.mark_sent();
    ring.push(at(60));
    check(ring.unsent() == 2 && ring.next().t_s == 50, "dropping a sent reading keeps the cursor on the next unsent");
  }
  // Rewind after the connection was found dead
  {
    leoiot::ReadingRing<10> ring;
    for (uint32_t t = 100; t <= 190; t += 10) {
      ring.push(at(t));
      ring.mark_sent();
    }
    ring.rewind(160);
    check(ring.unsent() == 4 && ring.next().t_s == 160, "readings since the window are sent again");
    ring.rewind(300);
    check(ring.unsent() == 4, "rewind never moves the cursor forward");
    ring.rewind(0);
    check(ring.unsent() == 10 && ring.next().t_s == 100, "rewind to the start");
    ring.mark_sent();
    ring.mark_sent();
    ring.mark_sent();
    ring.rewind(170);
    check(ring.unsent() == 7 && ring.next().t_s == 130, "rewind during a backlog keeps the backlog position");
  }
  {
    leoiot::ReadingRing<2> ring;
    ring.mark_sent();
    check(ring.unsent() == 0 && ring.size() == 0, "mark_sent on an empty ring does nothing");
  }
  // The real buffer
  check(sizeof(leoiot::Reading) == 16, "16 bytes per reading");
  check(sizeof(leoiot::readings) <= 12 * 1024, "2 hours of readings fit in 12 kB");

  if (failures == 0)
    std::cout << "readings_test: all passed\n";
  return failures == 0 ? 0 : 1;
}
