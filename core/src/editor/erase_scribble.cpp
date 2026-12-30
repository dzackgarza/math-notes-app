#include "editor/erase_scribble.h"

#include <algorithm>
#include <cmath>
#include <limits>

namespace ink_engine {
namespace {

struct Point2 {
  double x, y;
};

Point2 At(const InkPenSample &sample) { return {sample.x, sample.y}; }
Point2 Sub(Point2 a, Point2 b) { return {a.x - b.x, a.y - b.y}; }
double Dot(Point2 a, Point2 b) { return a.x * b.x + a.y * b.y; }
double Distance(Point2 a, Point2 b) { return std::hypot(a.x - b.x, a.y - b.y); }

} // namespace

bool IsEraseScribble(const std::vector<InkPenSample> &samples,
                     double view_scale) {
  if (samples.size() < 7 || !(view_scale > 0))
    return false;
  Point2 mean{0, 0};
  for (const auto &sample : samples) {
    mean.x += sample.x;
    mean.y += sample.y;
  }
  mean.x /= samples.size();
  mean.y /= samples.size();
  double xx = 0, xy = 0, yy = 0;
  for (const auto &sample : samples) {
    const double x = sample.x - mean.x, y = sample.y - mean.y;
    xx += x * x;
    xy += x * y;
    yy += y * y;
  }
  const double angle = 0.5 * std::atan2(2 * xy, xx - yy);
  Point2 axis{std::cos(angle), std::sin(angle)};
  Point2 across{-axis.y, axis.x};
  double minimum = std::numeric_limits<double>::infinity();
  double maximum = -minimum, cross_min = minimum, cross_max = -minimum;
  for (const auto &sample : samples) {
    const double along = Dot(Sub(At(sample), mean), axis);
    const double across_position = Dot(Sub(At(sample), mean), across);
    minimum = std::min(minimum, along);
    maximum = std::max(maximum, along);
    cross_min = std::min(cross_min, across_position);
    cross_max = std::max(cross_max, across_position);
  }
  const double extent = maximum - minimum;
  if (extent < 28 / view_scale || extent < (cross_max - cross_min) * 1.3)
    return false;
  int reversals = 0, direction = 0;
  double travel = 0;
  for (size_t i = 1; i < samples.size(); ++i) {
    double dx = Dot(Sub(At(samples[i]), At(samples[i - 1])), axis);
    travel += Distance(At(samples[i]), At(samples[i - 1]));
    int next = dx > 3 / view_scale ? 1 : dx < -3 / view_scale ? -1 : 0;
    if (next && direction && next != direction)
      ++reversals;
    if (next)
      direction = next;
  }
  return reversals >= 3 && travel > extent * 3.5;
}

} // namespace ink_engine
