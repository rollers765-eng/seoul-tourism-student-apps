"use strict";
// Low-frequency onsets measured from each in-game recording. See ops/pedal-waveform.py.
const pedalAccentTimes = {
  "growing-idol": {
    "easy": [
      7.675,
      33.665,
      56.985,
      89.46
    ],
    "normal": [
      7.675,
      22.645,
      34.99,
      50.6098,
      61.385,
      70.395,
      83.9877
    ]
  },
  "bell": {
    "easy": [
      10.56,
      26.635
    ],
    "normal": [
      9.2271,
      19.4057,
      26.37
    ]
  },
  "this-is-the-way": {
    "easy": [
      17.145,
      34.115,
      54.12,
      75.34,
      94.725
    ],
    "normal": [
      14.732,
      27.45,
      38.068,
      51.695,
      61.39,
      72.918,
      92.3,
      97.755
    ]
  },
  "growing-band": {
    "easy": [
      5.165,
      29.365,
      48.335,
      76.41
    ],
    "normal": [
      5.84,
      20.8732,
      30.7124,
      48.335,
      59.2827,
      72.6305,
      80.2001
    ]
  }
};
