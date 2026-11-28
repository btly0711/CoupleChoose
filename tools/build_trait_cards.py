#!/usr/bin/env python3
"""Generate the 192x256 trait cards used in the questionnaire.

The pictograms come from Lucide (https://lucide.dev, ISC License).
Run this only if you want to regenerate the SVGs in assets/images/.

    python tools/build_trait_cards.py
"""

from __future__ import annotations

import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "images"
ICON_URL = "https://unpkg.com/lucide-static@latest/icons/{name}.svg"

# key, display name, cost, lucide icon
TRAITS = [
    ("bipolar", "躁郁症", 6, "sun-moon"),
    ("yandere", "病娇", 4, "heart-crack"),
    ("chef", "大厨", -5, "chef-hat"),
    ("memory", "记忆超群", -2, "brain"),
    ("busy", "大忙人", 3, "alarm-clock"),
    ("geek", "极客", -6, "terminal"),
    ("disabled", "残疾", 8, "accessibility"),
    ("gamer", "游戏高手", -3, "gamepad-2"),
    ("avoidant", "回避型依恋", 3, "door-open"),
    ("secure", "安全型依恋", -6, "anchor"),
    ("gpa", "GPA4.0", -4, "graduation-cap"),
    ("groupchat", "水群狂魔", 3, "messages-square"),
    ("finance", "财务管家", -4, "wallet"),
    ("meme", "抽象小鬼", 2, "ghost"),
    ("therapist", "心理咨询师", -6, "armchair"),
    ("obedient", "乖巧", 1, "badge-check"),
    ("fx", "FX战士", 8, "chart-candlestick"),
    ("anorexia", "厌食症", 4, "utensils"),
    ("maimai", "舞萌痴", -2, "music-4"),
    ("streamer", "大主播", -3, "mic"),
    ("neet", "平成废宅", -2, "tv"),
    ("coser", "coser", -5, "venetian-mask"),
    ("longdistance", "异地恋", 4, "globe"),
    ("gossip", "小道消息", -3, "ear"),
    ("gender", "性别错乱", 10, "venus-and-mars"),
]

CARD = """<svg xmlns="http://www.w3.org/2000/svg" width="192" height="256" viewBox="0 0 192 256" role="img">
  <title>{name}</title>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fcf8f0"/>
      <stop offset="1" stop-color="#f0e6d5"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="46%" r="52%">
      <stop offset="0" stop-color="#a17a3e" stop-opacity=".20"/>
      <stop offset="1" stop-color="#a17a3e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="192" height="256" rx="10" fill="url(#bg)"/>
  <rect x="7.5" y="7.5" width="177" height="241" rx="8" fill="none" stroke="#211d17" stroke-opacity=".16"/>
  <rect x="13" y="13" width="166" height="230" rx="5" fill="none" stroke="#a17a3e" stroke-opacity=".18" stroke-dasharray="1 5"/>
  <circle cx="96" cy="118" r="67" fill="url(#halo)"/>
  <circle cx="96" cy="118" r="54" fill="none" stroke="#a17a3e" stroke-opacity=".35"/>
  <circle cx="96" cy="118" r="48" fill="none" stroke="#211d17" stroke-opacity=".08" stroke-dasharray="1 4"/>
  <g transform="translate(48 70) scale(4)" fill="none" stroke="#211d17" stroke-width=".72" stroke-linecap="round" stroke-linejoin="round">
{icon}
  </g>
  <path d="M78 34h36" stroke="#9d3b35" stroke-opacity=".55" stroke-width=".8"/>
  <circle cx="96" cy="34" r="2.2" fill="#9d3b35"/>
  <circle cx="83" cy="34" r="1.1" fill="#9d3b35" opacity=".45"/>
  <circle cx="109" cy="34" r="1.1" fill="#9d3b35" opacity=".45"/>
  <path d="M96 206v14" stroke="#a17a3e" stroke-opacity=".4" stroke-width=".8"/>
  <circle cx="96" cy="226" r="4" fill="{cost_color}"/>
  <circle cx="80" cy="226" r="1.3" fill="#a17a3e" opacity=".5"/>
  <circle cx="112" cy="226" r="1.3" fill="#a17a3e" opacity=".5"/>
</svg>
"""


def fetch_icon(name: str) -> str:
    with urllib.request.urlopen(ICON_URL.format(name=name), timeout=30) as response:
        svg = response.read().decode("utf-8")
    match = re.search(r"<svg[^>]*>(.*)</svg>", svg, re.S)
    if not match:
        raise RuntimeError(f"could not parse icon {name}")
    inner = re.sub(r"<!--.*?-->", "", match.group(1), flags=re.S)
    # Some Lucide icons use currentColor on child nodes; the group already sets ink.
    inner = inner.replace('stroke="currentColor"', 'stroke="#211d17"')
    inner = inner.replace('fill="currentColor"', 'fill="#211d17"')
    return inner.strip()


def cost_color(cost: int) -> str:
    if cost > 0:
        return "#256553"
    if cost < 0:
        return "#9d3b35"
    return "#a17a3e"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for key, name, cost, icon_name in TRAITS:
        icon = fetch_icon(icon_name)
        svg = CARD.format(name=name, icon=icon, cost_color=cost_color(cost))
        path = OUT_DIR / f"trait-{key}.svg"
        path.write_text(svg + "\n", encoding="utf-8")
        print(f"wrote {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
