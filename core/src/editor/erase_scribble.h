#pragma once

#include <vector>

#include "ink.h"

namespace ink_engine {

// A compact back-and-forth stroke is an erase gesture when it crosses ink.
bool IsEraseScribble(const std::vector<InkPenSample> &samples, double view_scale);

}  // namespace ink_engine
