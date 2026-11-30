#pragma once
// Readings of nili3 for the readings topic (nili3/readings): one JSON object per reading with
// its measurement time, kept through network dropouts and sent oldest first.
// Specified in openspec/specs/sensors/box-firmware/ ("The box keeps its readings through a
// network dropout") and openspec/specs/sensors/collector/ (readings topics).
// Plain C++ without ESPHome, so that tests/readings_test.cpp can run it on a computer.

#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>

namespace leoiot {

// One reading. t_s is the measurement time in seconds since the epoch, 0 if the clock was not
// synchronised. A quantity the box has no current value for is NAN and left out of the message.
struct Reading {
  uint32_t t_s;
  float co2;
  float temperature;
  float humidity;
};

// The latest value of one quantity and when it arrived (millis()).
class Latest {
 public:
  void set(float value, uint32_t now_ms) {
    this->value_ = value;
    this->at_ms_ = now_ms;
    this->has_ = true;
  }
  // The value, or NAN if there is none or it is older than max_age_ms (the sensor stopped).
  float get(uint32_t now_ms, uint32_t max_age_ms) const {
    if (!this->has_ || now_ms - this->at_ms_ > max_age_ms)
      return NAN;
    return this->value_;
  }

 private:
  float value_{NAN};
  uint32_t at_ms_{0};
  bool has_{false};
};

// Writes the JSON object of a reading to out, for example
// {"t":1795507200000,"co2":868,"temperature":22.4,"humidity":47.1}. "t" is left out when
// with_time is false. Returns the length, or 0 if the reading has no quantity or out is too small.
inline size_t format_reading(char *out, size_t size, const Reading &r, bool with_time) {
  if (size == 0)
    return 0;
  size_t n = 0;
  int fields = 0;
  auto add = [&](const char *fmt, auto value) {
    if (n >= size)
      return;
    int w = snprintf(out + n, size - n, fmt, fields == 0 ? "{" : ",", value);
    n = w < 0 ? size : n + static_cast<size_t>(w);
    fields++;
  };
  if (with_time)
    add("%s\"t\":%llu", static_cast<unsigned long long>(r.t_s) * 1000ULL);
  int quantities = 0;
  if (!std::isnan(r.co2)) {
    add("%s\"co2\":%.0f", static_cast<double>(r.co2));
    quantities++;
  }
  if (!std::isnan(r.temperature)) {
    add("%s\"temperature\":%.1f", static_cast<double>(r.temperature));
    quantities++;
  }
  if (!std::isnan(r.humidity)) {
    add("%s\"humidity\":%.1f", static_cast<double>(r.humidity));
    quantities++;
  }
  if (quantities == 0 || n + 2 > size) {
    out[0] = '\0';
    return 0;
  }
  out[n++] = '}';
  out[n] = '\0';
  return n;
}

// The readings of the last N measurements that carry a time, oldest first. Every reading stays
// until N newer ones have pushed it out, sent or not: after a dropout the box sends the unsent
// ones, and rewind() makes it send again those it handed to the MQTT client shortly before the
// connection was found dead, which the broker may never have received. The collector stores a
// reading sent twice as one point, so sending one again does no harm.
template<size_t N> class ReadingRing {
 public:
  void push(const Reading &r) {
    if (this->count_ == N) {
      this->head_ = (this->head_ + 1) % N;
      this->count_--;
      if (this->sent_ > 0)
        this->sent_--;
    }
    this->buf_[(this->head_ + this->count_) % N] = r;
    this->count_++;
  }
  size_t size() const { return this->count_; }
  size_t unsent() const { return this->count_ - this->sent_; }
  // The oldest reading not sent yet; only valid while unsent() > 0.
  const Reading &next() const { return this->buf_[(this->head_ + this->sent_) % N]; }
  void mark_sent() {
    if (this->sent_ < this->count_)
      this->sent_++;
  }
  // Marks the readings measured at or after since_s as not sent.
  void rewind(uint32_t since_s) {
    while (this->sent_ > 0 && this->buf_[(this->head_ + this->sent_ - 1) % N].t_s >= since_s)
      this->sent_--;
  }

 private:
  Reading buf_[N]{};
  size_t head_{0};
  size_t count_{0};
  size_t sent_{0};
};

// 2 hours of readings at one every 10 seconds, 16 bytes each.
constexpr size_t READINGS_KEPT = 720;
constexpr uint32_t READING_MAX_AGE_MS = 25000;  // a sensor that missed two updates counts as stopped
constexpr uint32_t RESEND_WINDOW_S = 180;       // keepalive 60 s: a dead link is noticed within 90 s

inline Latest latest_co2, latest_temperature, latest_humidity;
inline ReadingRing<READINGS_KEPT> readings;

}  // namespace leoiot
