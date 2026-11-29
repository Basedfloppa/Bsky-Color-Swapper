const elements = {
  sliders: {
    red: document.getElementById("red"),
    blue: document.getElementById("blue"),
    green: document.getElementById("green"),
    hue: document.getElementById("hue"),
    saturation: document.getElementById("saturation"),
    lightness: document.getElementById("lightness"),
    alpha: document.getElementById("alpha"),
  },
  values: {
    redVal: document.getElementById("redValue"),
    blueVal: document.getElementById("blueValue"),
    greenVal: document.getElementById("greenValue"),
    hueVal: document.getElementById("hueValue"),
    saturationVal: document.getElementById("saturationValue"),
    lightnessVal: document.getElementById("lightnessValue"),
    alphaVal: document.getElementById("alphaValue"),
  },
  rainbow: document.getElementById("rainbow"),
  hex: document.getElementById("hex"),
  swatch: document.getElementById("colorSwatch"),
  colorId: document.getElementById("colorId"),
  colorLabel: document.getElementById("colorLabel"),
  buttons: document.querySelectorAll(".container .row"),
  exportButton: document.getElementById("export-button"),
  exportText: document.getElementById("export-text-area"),
  copyExportButton: document.getElementById("copy-export-button"),
  importButton: document.getElementById("import-button"),
  importText: document.getElementById("import-text-area"),
  icons: {
    clipboard:
      "<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='currentColor' class='bi bi-clipboard' viewBox='0 0 16 16'><path d='M4 1.5H3a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3.5a2 2 0 0 0-2-2h-1v1h1a1 1 0 0 1 1 1V14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1h1z'/><path d='M9.5 1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5zm-3-1A1.5 1.5 0 0 0 5 1.5v1A1.5 1.5 0 0 0 6.5 4h3A1.5 1.5 0 0 0 11 2.5v-1A1.5 1.5 0 0 0 9.5 0z'/></svg>",
    checkmark:
      "<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='currentColor' class='bi bi-check' viewBox='0 0 16 16'><path d='M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425z'/></svg>",
  },
};

try {
  var browserApi = browser;
} catch {
  var browserApi = chrome;
}

// Event Listeners on input sliders
Object.values(elements.sliders).forEach((slider) =>
  slider.addEventListener("input", updateColor)
);
elements.hex.addEventListener("input", updateColor);
elements.rainbow.addEventListener("change", () => {
  browserApi.runtime.sendMessage({ type: "toggleRainbow" });
});

// Event listeners on Import/Export
elements.exportButton.addEventListener("click", exportTheme);
elements.importButton.addEventListener("click", importTheme);

// Event listeners on Save/Set buttons for custom themes
document.getElementById("save-theme-1").addEventListener("click", () => {
  saveTheme("1");
});
document.getElementById("save-theme-2").addEventListener("click", () => {
  saveTheme("2");
});
document.getElementById("set-theme-1").addEventListener("click", () => {
  setTheme("1");
});
document.getElementById("set-theme-2").addEventListener("click", () => {
  setTheme("2");
});

// Event listeners on the colour rows.
elements.buttons.forEach((row) =>
  row
    .querySelector('input[name="token"]')
    .addEventListener("change", () => handleButtonClick(row))
);

function handleButtonClick(button) {
  const svgId = button.querySelector("svg").id;
  elements.colorId.textContent = svgId;
  setColor(svgId);
}

// Event listentr for page load
document.addEventListener("DOMContentLoaded", init);

// Helper for getting all color ids
function getSvgIds() {
  return Array.from(document.querySelectorAll("div svg"))
    .map((x) => x.id)
    .filter((x) => x !== "");
}

// Initializations of color values
async function init() {
  const options = getSvgIds();
  for (let option of options) {
    const element = document.getElementById(option);
    if (element) {
      const color = await getStorageValue(option);
      element.style.fill = color ?? "rgb(0,0,0)";
    }
  }

  if (elements.colorId.textContent) {
    setColor(elements.colorId.textContent);
  }

  elements.rainbow.checked = await getStorageValue("rainbow") == true;
}

// Export current theme
async function exportTheme() {
  let result = [];

  for (const button of elements.buttons) {
    const svgElement = button.querySelector("svg").getAttribute("id");
    let color = await getStorageValue(svgElement);
    result = result.concat(svgElement + ":" + color);
  }

  elements.exportText.value = compressToUrlSafe(result.join(";"));
  elements.copyExportButton.innerHTML = elements.icons.checkmark;
  await navigator.clipboard.writeText(elements.exportText.value);
}

// Import theme
async function importTheme() {
  let colors = decompressFromUrlSafe(elements.importText.value).split(";");

  for (const color of colors) {
    await browserApi.storage.local.set({
      [color.split(":")[0]]: color.split(":")[1],
    });
  }

  reset();
}

// Wrapper for getting values from extention storage
function getStorageValue(key) {
  return new Promise((resolve) => {
    browserApi.storage.local.get([key], (result) => {
      resolve(result[key]);
    });
  });
}

// A colour stays "rgb(...)"/"hsl(...)" while it is opaque; alpha is written out
// only below 1, so themes saved before RGBA/HSLA keep their exact form.
function cssColor(name, channels, alpha) {
  return alpha < 1 ? `${name}a(${channels}, ${alpha})` : `${name}(${channels})`;
}

// Alpha is edited in one place, so every format shows it the same way.
function showAlpha(alpha) {
  const value = Math.round(Math.min(1, Math.max(0, Number(alpha))) * 100) / 100;
  elements.sliders.alpha.value = value;
  elements.values.alphaVal.textContent = value;
}

// Update input values
function updateColor(event) {
  const activeTab = document.querySelector('input[name="fmt"]:checked')?.value;
  // typing in the hex field owns the colour, including the alpha it carries
  const typingHex = event && event.target === elements.hex;
  let alpha = elements.sliders.alpha.value;
  let color = "";

  switch (activeTab) {
    case "rgba":
      color = cssColor(
        "rgb",
        `${elements.sliders.red.value}, ${elements.sliders.green.value}, ${elements.sliders.blue.value}`,
        alpha
      );
      updateRgbVal();
      break;
    case "hsla":
      color = cssColor(
        "hsl",
        `${elements.sliders.hue.value}, ${elements.sliders.saturation.value}%, ${elements.sliders.lightness.value}%`,
        alpha
      );
      updateHslVal();
      break;
    case "hex": {
      const hexRgb =
        convertToRgb(elements.hex.value) || { r: 0, g: 0, b: 0, a: 1 };
      // a typed hex owns its alpha; a moved slider owns it instead
      if (typingHex) alpha = hexRgb.a;
      setSliders(hexRgb);
      color = rgbToHex(hexRgb.r, hexRgb.g, hexRgb.b, alpha);
      // the slider writes the eight-digit form back; typing must not fight the caret
      if (!typingHex) elements.hex.value = color;
      break;
    }
  }

  const rgb = convertToRgb(color) || { r: 0, g: 0, b: 0, a: 1 };
  showAlpha(alpha);
  // the field and the bars follow the colour, whichever format produced it
  if (activeTab !== "hex")
    elements.hex.value = rgbToHex(rgb.r, rgb.g, rgb.b, rgb.a);
  paintTracks(rgb);

  // Handle errors for incorrectly initialized elements
  if (!elements.colorId.textContent) return;

  document.getElementById(elements.colorId.textContent).style.fill = color;
  elements.swatch.style.backgroundColor = color;
  browserApi.storage.local.set({ [elements.colorId.textContent]: color });
  browserApi.runtime.sendMessage({ type: "applyTheme" });
}

// The tabs all show one colour, so they all read the same sliders.
function setSliders({ r, g, b }, hsl = rgbToHsl(r, g, b)) {
  elements.sliders.red.value = r;
  elements.sliders.green.value = g;
  elements.sliders.blue.value = b;
  updateRgbVal();
  elements.sliders.hue.value = hsl.h;
  elements.sliders.saturation.value = hsl.s;
  elements.sliders.lightness.value = hsl.l;
  updateHslVal();
}

// Change input values and color
async function setColor(id) {
  id = id ?? elements.colorId.textContent;

  const row = document.querySelector(`.container input[value="${id}"]`);
  if (row) row.checked = true;

  let color = (await getStorageValue(id)) || "rgb(0,0,0)";
  const colorRgb = convertToRgb(color) || { r: "0", g: "0", b: "0", a: 1 };

  elements.colorLabel.textContent = `Picked: ${id
    .replace("ColorMap--", " ")
    .replaceAll("-", " ")}`;
  // the stored string is CSS already, so rgba/hsla/8-digit hex keep their alpha
  elements.swatch.style.backgroundColor = color;

  // an hsla value keeps the H/S/L that was typed; anything else is measured
  setSliders(
    colorRgb,
    parseHslString(color) || rgbToHsl(colorRgb.r, colorRgb.g, colorRgb.b)
  );

  showAlpha(colorRgb.a);
  elements.hex.value = rgbToHex(colorRgb.r, colorRgb.g, colorRgb.b, colorRgb.a);
  paintTracks(colorRgb);
}

// Resets option menu
async function reset() {
  const options = getSvgIds();
  const picked = elements.colorId.textContent;

  for (let option of options) {
    elements.colorId.textContent = option;
    await setColor(option);
    updateColor();
  }

  // the loop leaves the last key selected; put the row back where the user was
  elements.colorId.textContent = picked;
  await setColor(picked);
}

// Update rgb input values
function updateRgbVal() {
  elements.values.redVal.textContent = elements.sliders.red.value;
  elements.values.greenVal.textContent = elements.sliders.green.value;
  elements.values.blueVal.textContent = elements.sliders.blue.value;
}

// Update hsl input values
function updateHslVal() {
  elements.values.hueVal.textContent = elements.sliders.hue.value;
  elements.values.saturationVal.textContent = elements.sliders.saturation.value;
  elements.values.lightnessVal.textContent = elements.sliders.lightness.value;
}

// The sliders are gradient bars, like in the mockup: each channel spans its own
// range while the other two stay at their current values, so the bar shows what
// moving the handle will produce.
function paintTracks(rgb) {
  const { h, s, l } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const hueStops = [0, 60, 120, 180, 240, 300, 360].map(
    (deg) => `hsl(${deg} ${s}% ${l}%)`
  );
  const paint = (input, ...colors) =>
    input.style.setProperty(
      "--track",
      `linear-gradient(90deg, ${colors.join(", ")})`
    );

  paint(
    elements.sliders.red,
    `rgb(0, ${rgb.g}, ${rgb.b})`,
    `rgb(255, ${rgb.g}, ${rgb.b})`
  );
  paint(
    elements.sliders.green,
    `rgb(${rgb.r}, 0, ${rgb.b})`,
    `rgb(${rgb.r}, 255, ${rgb.b})`
  );
  paint(
    elements.sliders.blue,
    `rgb(${rgb.r}, ${rgb.g}, 0)`,
    `rgb(${rgb.r}, ${rgb.g}, 255)`
  );
  paint(elements.sliders.hue, ...hueStops);
  paint(
    elements.sliders.saturation,
    `hsl(${h} 0% ${l}%)`,
    `hsl(${h} 100% ${l}%)`
  );
  paint(
    elements.sliders.lightness,
    `hsl(${h} ${s}% 0%)`,
    `hsl(${h} ${s}% 50%)`,
    `hsl(${h} ${s}% 100%)`
  );
  // transparent -> the colour itself, so the bar reads as "how solid"
  paint(
    elements.sliders.alpha,
    `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`,
    `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 1)`
  );
}

// Saves custom theme to storage
async function saveTheme(themeKey) {
  const theme = await Promise.all(
    Array.from(elements.buttons).map(async (button) => {
      const svgElement = button.querySelector("svg");
      if (!svgElement) {
        return null;
      }

      const svgId = svgElement.id;
      const color = await getStorageValue(svgId);

      return `${svgId}:${color}`;
    })
  );

  // Filter out any null results
  const validTheme = theme.filter(Boolean);

  // Save theme to storage
  await browserApi.storage.local.set({
    [`ColorMap-${themeKey}`]: validTheme.join(";"),
  });
}

// Sets theme from storage
async function setTheme(themeKey) {
  const themeData = await getStorageValue(`ColorMap-${themeKey}`);
  const theme = themeData?.split(";") || [];

  await Promise.all(
    theme.map(async (pair) => {
      const [id, color] = pair.split(":");
      if (id && color) {
        await browserApi.storage.local.set({ [id]: color });
      }
    })
  );
  reset();
}

// #region Compression

const map = [
  { "short": "cac", "long": "ColorMap--accent-color:" },
  { "short": "cach", "long": "ColorMap--accent-color-hover:" },
  { "short": "ccw", "long": "ColorMap--content-warnings:" },
  { "short": "ccwh", "long": "ColorMap--content-warnings-hover:" },
  { "short": "ctp", "long": "ColorMap--text-primary:" },
  { "short": "cts", "long": "ColorMap--text-secondary:" },
  { "short": "cbi", "long": "ColorMap--butterfly-icon:" },
  { "short": "cb", "long": "ColorMap--background:" },
  { "short": "cbc", "long": "ColorMap--border-color:" },
  { "short": "cmbt", "long": "ColorMap--main-button-text:" }
];

const keyStrUriSafe =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";

function compressToUrlSafe(input) {
  map.forEach(mapping => {
    input = input.replace(mapping.long, mapping.short)
  });
  return compress(input, 6, value => keyStrUriSafe.charAt(value));
}

function decompressFromUrlSafe(compressed) {
  let output = decompress(
    compressed.length,
    32, // 1 << 5
    index => keyStrUriSafe.indexOf(compressed.charAt(index))
  );
  map.forEach(mapping => {
    output = output.replace(mapping.short, mapping.long)
  });
  return output;
}

function compress(uncompressed, bitsPerChar, getCharFromInt) {
  if (uncompressed == null) {
    return "";
  }

  const context_dictionary = Object.create(null);
  const context_dictionaryToCreate = Object.create(null);

  let context_c = "";
  let context_wc = "";
  let context_w = "";
  let context_enlargeIn = 2;
  let context_dictSize = 3;
  let context_numBits = 2;

  const context_data = [];
  let context_data_val = 0;
  let context_data_position = 0;

  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

  const writeBit = (bit) => {
    context_data_val = (context_data_val << 1) | bit;

    if (context_data_position === bitsPerChar - 1) {
      context_data_position = 0;
      context_data.push(getCharFromInt(context_data_val));
      context_data_val = 0;
    } else {
      context_data_position += 1;
    }
  };

  const writeBits = (value, count) => {
    let current = value;

    for (let i = 0; i < count; i += 1) {
      writeBit(current & 1);
      current >>= 1;
    }
  };

  const enlargeDictionaryIfNeeded = () => {
    context_enlargeIn -= 1;

    if (context_enlargeIn === 0) {
      context_enlargeIn = Math.pow(2, context_numBits);
      context_numBits += 1;
    }
  };

  const writeCreatedEntry = (entry) => {
    const charCode = entry.charCodeAt(0);

    if (charCode < 256) {
      writeBits(0, context_numBits);
      writeBits(charCode, 8);
    } else {
      writeBits(1, context_numBits);
      writeBits(charCode, 16);
    }

    enlargeDictionaryIfNeeded();
    delete context_dictionaryToCreate[entry];
  };

  for (let ii = 0; ii < uncompressed.length; ii += 1) {
    context_c = uncompressed.charAt(ii);

    if (!has(context_dictionary, context_c)) {
      context_dictionary[context_c] = context_dictSize++;
      context_dictionaryToCreate[context_c] = true;
    }

    context_wc = context_w + context_c;

    if (has(context_dictionary, context_wc)) {
      context_w = context_wc;
    } else {
      if (has(context_dictionaryToCreate, context_w)) {
        writeCreatedEntry(context_w);
      } else {
        writeBits(context_dictionary[context_w], context_numBits);
      }

      enlargeDictionaryIfNeeded();

      context_dictionary[context_wc] = context_dictSize++;
      context_w = context_c;
    }
  }

  if (context_w !== "") {
    if (has(context_dictionaryToCreate, context_w)) {
      writeCreatedEntry(context_w);
    } else {
      writeBits(context_dictionary[context_w], context_numBits);
    }

    enlargeDictionaryIfNeeded();
  }

  // Mark the end of the stream
  writeBits(2, context_numBits);

  // Flush the last char
  while (true) {
    context_data_val <<= 1;

    if (context_data_position === bitsPerChar - 1) {
      context_data.push(getCharFromInt(context_data_val));
      break;
    }

    context_data_position += 1;
  }

  return context_data.join("");
}

function decompress(length, resetValue, getNextValue) {
  const dictionary = [];
  const result = [];

  const data = {
    val: getNextValue(0),
    position: resetValue,
    index: 1,
  };

  let enlargeIn = 4;
  let dictSize = 4;
  let numBits = 3;
  let entry = "";
  let c;

  for (let i = 0; i < 3; i += 1) {
    dictionary[i] = String(i);
  }

  const readBits = (bitCount) => {
    let bits = 0;
    let maxpower = Math.pow(2, bitCount);
    let power = 1;

    while (power !== maxpower) {
      const resb = data.val & data.position;

      data.position >>= 1;

      if (data.position === 0) {
        data.position = resetValue;
        data.val = getNextValue(data.index++);
      }

      bits |= (resb > 0 ? 1 : 0) * power;
      power <<= 1;
    }

    return bits;
  };

  let bits = readBits(2);

  switch (bits) {
    case 0:
      c = String.fromCharCode(readBits(8));
      break;

    case 1:
      c = String.fromCharCode(readBits(16));
      break;

    case 2:
      return "";

    default:
      return null;
  }

  if (c === undefined) {
    throw new Error("No character found");
  }

  dictionary[3] = c;

  let w = c;
  result.push(c);

  while (true) {
    if (data.index > length) {
      return "";
    }

    bits = readBits(numBits);
    c = bits;

    switch (c) {
      case 0:
        dictionary[dictSize++] = String.fromCharCode(readBits(8));
        c = dictSize - 1;
        enlargeIn -= 1;
        break;

      case 1:
        dictionary[dictSize++] = String.fromCharCode(readBits(16));
        c = dictSize - 1;
        enlargeIn -= 1;
        break;

      case 2:
        return result.join("");
    }

    if (enlargeIn === 0) {
      enlargeIn = Math.pow(2, numBits);
      numBits += 1;
    }

    if (dictionary[c]) {
      entry = dictionary[c];
    } else if (c === dictSize) {
      entry = w + w.charAt(0);
    } else {
      return null;
    }

    result.push(entry);

    // Add w + entry[0] to the dictionary.
    dictionary[dictSize++] = w + entry.charAt(0);

    enlargeIn -= 1;
    w = entry;

    if (enlargeIn === 0) {
      enlargeIn = Math.pow(2, numBits);
      numBits += 1;
    }
  }
}

// #endregion

// #region Colors

// Convert Hex to RGB; an eight-digit value carries its own alpha
function hexToRgb(hex) {
  hex = hex.replace(/^#/, "");
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const alpha = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
  const bigint = parseInt(hex.slice(0, 6), 16);
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
    a: alpha,
  };
}

// Convert RGB to Hex — eight digits once the colour is not fully opaque
function rgbToHex(r, g, b, a = 1) {
  const hex =
    "#" +
    [r, g, b]
      .map((x) => {
        const channel = x.toString(16);
        return channel.length === 1 ? "0" + channel : channel;
      })
      .join("");
  return a < 1 ? hex + Math.round(a * 255).toString(16).padStart(2, "0") : hex;
}

// Convert HSL to RGB
function hslToRgb(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return {
    r: Math.round(f(0) * 255),
    g: Math.round(f(8) * 255),
    b: Math.round(f(4) * 255),
  };
}

// Convert RGB to HSL
function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  let h,
    s,
    l = (max + min) / 2;

  if (max === min) {
    h = s = 0; // achromatic
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

// Convert Hex to HSL
function hexToHsl(hex) {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHsl(r, g, b);
}

// Parse an RGB(A) string to RGB object
function parseRgbString(rgbString) {
  const match = rgbString.match(/[\d.]+/g);
  if (!match) return null;
  return {
    r: parseInt(match[0]),
    g: parseInt(match[1]),
    b: parseInt(match[2]),
    a: match[3] === undefined ? 1 : parseFloat(match[3]),
  };
}

// Parse an HSL(A) string to HSL object
function parseHslString(hslString) {
  const match = hslString.match(
    /hsla?\((\d+),\s*(\d+)%,\s*(\d+)%(?:,\s*([\d.]+))?/
  );
  if (!match) return null;
  return {
    h: parseInt(match[1]),
    s: parseInt(match[2]),
    l: parseInt(match[3]),
    a: match[4] === undefined ? 1 : parseFloat(match[4]),
  };
}

// Convert color string to RGB
function convertToRgb(color) {
  if (!color || typeof color !== "string") return null;

  if (color.startsWith("hsl")) {
    const hsl = parseHslString(color);
    if (!hsl) return null;
    return { ...hslToRgb(hsl.h, hsl.s, hsl.l), a: hsl.a };
  } else if (color.startsWith("#")) {
    return hexToRgb(color);
  } else if (color.startsWith("rgb")) {
    return parseRgbString(color);
  }
  return null;
}

// #region PreMadeThemes
const defaultLight = document.getElementById("DefaultLight");
defaultLight.addEventListener("click", DefaultLight);
function DefaultLight() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "rgb(16, 131, 254)",
      "ColorMap--accent-color-hover": "rgb(1, 104, 213)",
      "ColorMap--butterfly-icon": "rgb(16, 131, 254)",
      "ColorMap--background": "rgb(255, 255, 255)",
      "ColorMap--alt-text-background": "rgb(255, 255, 255)",
      "ColorMap--content-warnings": "rgb(241, 243, 245)",
      "ColorMap--content-warnings-hover": "rgb(226, 231, 236)",
      "ColorMap--text-primary": "rgb(11, 15, 20)",
      "ColorMap--text-secondary": "rgb(66, 87, 108)",
      "ColorMap--border-color": "rgb(212, 219, 226)",
      "ColorMap--main-button-text": "rgb(11, 15, 20)",
    },
    reset
  );
}

const defaultDim = document.getElementById("DefaultDim");
defaultDim.addEventListener("click", DefaultDim);
function DefaultDim() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "rgb(32, 139, 254)",
      "ColorMap--accent-color-hover": "rgb(76, 162, 254)",
      "ColorMap--butterfly-icon": "rgb(32, 139, 254)",
      "ColorMap--background": "rgb(22, 30, 39)",
      "ColorMap--alt-text-background": "rgb(22, 30, 39)",
      "ColorMap--content-warnings": "rgb(30, 41, 54)",
      "ColorMap--content-warnings-hover": "rgb(30, 41, 54)",
      "ColorMap--text-primary": "rgb(241, 243, 245)",
      "ColorMap--text-secondary": "rgb(174, 187, 201)",
      "ColorMap--border-color": "rgb(46, 64, 82)",
      "ColorMap--main-button-text": "rgb(241, 243, 245)",
    },
    reset
  );
}

const defaultDark = document.getElementById("DefaultDark");
defaultDark.addEventListener("click", DefaultDark);
function DefaultDark() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "rgb(16, 131, 254)",
      "ColorMap--accent-color-hover": "rgb(52, 150, 254)",
      "ColorMap--butterfly-icon": "rgb(16, 131, 254)",
      "ColorMap--background": "rgb(0, 0, 0)",
      "ColorMap--alt-text-background": "rgb(0, 0, 0)",
      "ColorMap--content-warnings": "rgb(20, 27, 35)",
      "ColorMap--content-warnings-hover": "rgb(28, 39, 50)",
      "ColorMap--text-primary": "rgb(241, 243, 245)",
      "ColorMap--text-secondary": "rgb(140, 158, 178)",
      "ColorMap--border-color": "rgb(37, 51, 66)",
      "ColorMap--main-button-text": "rgb(241, 243, 245)",
    },
    reset
  );
}

const pinkLight = document.getElementById("PinkLight");
pinkLight.addEventListener("click", PinkLight);
async function PinkLight() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#ff008e",
      "ColorMap--accent-color-hover": "#ef006a",
      "ColorMap--butterfly-icon": "#fd0093",
      "ColorMap--background": "#ffffff",
      "ColorMap--alt-text-background": "#ffffff",
      "ColorMap--content-warnings": "#fbf7f8",
      "ColorMap--content-warnings-hover": "#eee3e9",
      "ColorMap--text-primary": "#0f0609",
      "ColorMap--text-secondary": "#733c59",
      "ColorMap--border-color": "#e6d5dd",
      "ColorMap--main-button-text": "#11060a",
    },
    reset
  );
}

const pinkDim = document.getElementById("PinkDim");
pinkDim.addEventListener("click", PinkDim);
async function PinkDim() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#f60494",
      "ColorMap--accent-color-hover": "#ff42a6",
      "ColorMap--butterfly-icon": "#ff0090",
      "ColorMap--background": "#27121b",
      "ColorMap--alt-text-background": "#27121b",
      "ColorMap--content-warnings": "#39162a",
      "ColorMap--content-warnings-hover": "#381929",
      "ColorMap--text-primary": "#f8f4f5",
      "ColorMap--text-secondary": "#d1b2c2",
      "ColorMap--border-color": "#562a41",
      "ColorMap--main-button-text": "#f6f4f5",
    },
    reset
  );
}

const pinkDark = document.getElementById("PinkDark");
pinkDark.addEventListener("click", PinkDark);
async function PinkDark() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#ff008a",
      "ColorMap--accent-color-hover": "#ff169d",
      "ColorMap--butterfly-icon": "#ff0188",
      "ColorMap--background": "#000000",
      "ColorMap--alt-text-background": "#000000",
      "ColorMap--content-warnings": "#231016",
      "ColorMap--content-warnings-hover": "#2f1822",
      "ColorMap--text-primary": "#f7f1f3",
      "ColorMap--text-secondary": "#bb8a9d",
      "ColorMap--border-color": "#461f32",
      "ColorMap--main-button-text": "#f5f3f4",
    },
    reset
  );
}

const fuchsiaLight = document.getElementById("FuchsiaLight");
fuchsiaLight.addEventListener("click", FuchsiaLight);
async function FuchsiaLight() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#f900f4",
      "ColorMap--accent-color-hover": "#cf01c6",
      "ColorMap--butterfly-icon": "#f901f5",
      "ColorMap--background": "#ffffff",
      "ColorMap--alt-text-background": "#ffffff",
      "ColorMap--content-warnings": "#f5f5f7",
      "ColorMap--content-warnings-hover": "#eee4ed",
      "ColorMap--text-primary": "#0e070f",
      "ColorMap--text-secondary": "#694068",
      "ColorMap--border-color": "#e4d6e3",
      "ColorMap--main-button-text": "#10060f",
    },
    reset
  );
}

const fuchsiaDim = document.getElementById("FuchsiaDim");
fuchsiaDim.addEventListener("click", FuchsiaDim);
async function FuchsiaDim() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#fa01f3",
      "ColorMap--accent-color-hover": "#ff45f4",
      "ColorMap--butterfly-icon": "#f900f2",
      "ColorMap--background": "#231222",
      "ColorMap--alt-text-background": "#231222",
      "ColorMap--content-warnings": "#321a32",
      "ColorMap--content-warnings-hover": "#321a34",
      "ColorMap--text-primary": "#f7f5f8",
      "ColorMap--text-secondary": "#cbb1cc",
      "ColorMap--border-color": "#4f2c4d",
      "ColorMap--main-button-text": "#f6f4f7",
    },
    reset
  );
}

const fuchsiaDark = document.getElementById("FuchsiaDark");
fuchsiaDark.addEventListener("click", FuchsiaDark);
async function FuchsiaDark() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#f900f4",
      "ColorMap--accent-color-hover": "#fb1ff1",
      "ColorMap--butterfly-icon": "#f800f7",
      "ColorMap--background": "#000000",
      "ColorMap--alt-text-background": "#000000",
      "ColorMap--content-warnings": "#1e101d",
      "ColorMap--content-warnings-hover": "#2f1a2d",
      "ColorMap--text-primary": "#f4f4f6",
      "ColorMap--text-secondary": "#b689b2",
      "ColorMap--border-color": "#401d3d",
      "ColorMap--main-button-text": "#f5f3f6",
    },
    reset
  );
}

const purpleLight = document.getElementById("PurpleLight");
purpleLight.addEventListener("click", PurpleLight);
async function PurpleLight() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#c100fe",
      "ColorMap--accent-color-hover": "#a003ea",
      "ColorMap--butterfly-icon": "#bf00fe",
      "ColorMap--background": "#ffffff",
      "ColorMap--alt-text-background": "#ffffff",
      "ColorMap--content-warnings": "#f6f6f8",
      "ColorMap--content-warnings-hover": "#eae2ed",
      "ColorMap--text-primary": "#0e070f",
      "ColorMap--text-secondary": "#604373",
      "ColorMap--border-color": "#e2d7e7",
      "ColorMap--main-button-text": "#0e070f",
    },
    reset
  );
}

const purpleDim = document.getElementById("PurpleDim");
purpleDim.addEventListener("click", PurpleDim);
async function PurpleDim() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#c920ff",
      "ColorMap--accent-color-hover": "#d45bf8",
      "ColorMap--butterfly-icon": "#ca21ff",
      "ColorMap--background": "#211428",
      "ColorMap--alt-text-background": "#211428",
      "ColorMap--content-warnings": "#291936",
      "ColorMap--content-warnings-hover": "#2b1b36",
      "ColorMap--text-primary": "#f6f6f8",
      "ColorMap--text-secondary": "#c7b3cf",
      "ColorMap--border-color": "#452f55",
      "ColorMap--main-button-text": "#f6f6f8",
    },
    reset
  );
}

const purpleDark = document.getElementById("PurpleDark");
purpleDark.addEventListener("click", PurpleDark);
async function PurpleDark() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#c401fd",
      "ColorMap--accent-color-hover": "#d23cff",
      "ColorMap--butterfly-icon": "#bf00fe",
      "ColorMap--background": "#000000",
      "ColorMap--alt-text-background": "#000000",
      "ColorMap--content-warnings": "#1c1121",
      "ColorMap--content-warnings-hover": "#281930",
      "ColorMap--text-primary": "#f5f5f7",
      "ColorMap--text-secondary": "#a98cba",
      "ColorMap--border-color": "#3b2343",
      "ColorMap--main-button-text": "#f4f4f6",
    },
    reset
  );
}

const coldGreenLight = document.getElementById("ColdGreenLight");
coldGreenLight.addEventListener("click", ColdGreenLight);
async function ColdGreenLight() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#02bc71",
      "ColorMap--accent-color-hover": "#009764",
      "ColorMap--butterfly-icon": "#00bb6f",
      "ColorMap--background": "#ffffff",
      "ColorMap--alt-text-background": "#ffffff",
      "ColorMap--content-warnings": "#f3f7f6",
      "ColorMap--content-warnings-hover": "#e0ece8",
      "ColorMap--text-primary": "#000c0a",
      "ColorMap--text-secondary": "#265e51",
      "ColorMap--border-color": "#d2dedc",
      "ColorMap--main-button-text": "#000c0a",
    },
    reset
  );
}

const coldGreenDim = document.getElementById("ColdGreenDim");
coldGreenDim.addEventListener("click", ColdGreenDim);
async function ColdGreenDim() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#01be84",
      "ColorMap--accent-color-hover": "#01caa0",
      "ColorMap--butterfly-icon": "#02bf7f",
      "ColorMap--background": "#081e1b",
      "ColorMap--alt-text-background": "#081e1b",
      "ColorMap--content-warnings": "#022b23",
      "ColorMap--content-warnings-hover": "#012c23",
      "ColorMap--text-primary": "#f4f8f7",
      "ColorMap--text-secondary": "#a3c2bd",
      "ColorMap--border-color": "#11463c",
      "ColorMap--main-button-text": "#f3f7f6",
    },
    reset
  );
}

const coldGreenDark = document.getElementById("ColdGreenDark");
coldGreenDark.addEventListener("click", ColdGreenDark);
async function ColdGreenDark() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#00ba71",
      "ColorMap--accent-color-hover": "#08c195",
      "ColorMap--butterfly-icon": "#00ba6f",
      "ColorMap--background": "#000000",
      "ColorMap--alt-text-background": "#000000",
      "ColorMap--content-warnings": "#061616",
      "ColorMap--content-warnings-hover": "#062923",
      "ColorMap--text-primary": "#f1f3f2",
      "ColorMap--text-secondary": "#75a79e",
      "ColorMap--border-color": "#0d3630",
      "ColorMap--main-button-text": "#f1f3f2",
    },
    reset
  );
}

const greenLight = document.getElementById("GreenLight");
greenLight.addEventListener("click", GreenLight);
async function GreenLight() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "rgb(0, 162, 1)",
      "ColorMap--accent-color-hover": "rgb(0, 134, 1)",
      "ColorMap--content-warnings": "rgb(243, 245, 240)",
      "ColorMap--content-warnings-hover": "rgb(231, 234, 225)",
      "ColorMap--text-primary": "rgb(9, 12, 1)",
      "ColorMap--text-secondary": "rgb(71, 92, 40)",
      "ColorMap--butterfly-icon": "rgb(9, 12, 1)",
      "ColorMap--background": "rgb(255, 255, 255)",
      "ColorMap--alt-text-background": "rgb(255, 255, 255)",
      "ColorMap--border-color": "rgb(219, 221, 208)",
      "ColorMap--main-button-text": "rgb(9, 12, 1)",
    },
    reset
  );
}

const greenDim = document.getElementById("GreenDim");
greenDim.addEventListener("click", GreenDim);
async function GreenDim() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#2ea20d",
      "ColorMap--accent-color-hover": "#5fbf00",
      "ColorMap--butterfly-icon": "#2caa00",
      "ColorMap--background": "#161e09",
      "ColorMap--alt-text-background": "#161e09",
      "ColorMap--content-warnings": "#1f280b",
      "ColorMap--content-warnings-hover": "#1f280d",
      "ColorMap--text-primary": "#f4f6f3",
      "ColorMap--text-secondary": "#b7c0a5",
      "ColorMap--border-color": "#324116",
      "ColorMap--main-button-text": "#f4f6f3",
    },
    reset
  );
}

const greenDark = document.getElementById("GreenDark");
greenDark.addEventListener("click", GreenDark);
async function GreenDark() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#01a100",
      "ColorMap--accent-color-hover": "#47b401",
      "ColorMap--butterfly-icon": "#01a602",
      "ColorMap--background": "#030000",
      "ColorMap--alt-text-background": "#030000",
      "ColorMap--content-warnings": "#111709",
      "ColorMap--content-warnings-hover": "#1b250d",
      "ColorMap--text-primary": "#f3f5f2",
      "ColorMap--text-secondary": "#90a376",
      "ColorMap--border-color": "#263410",
      "ColorMap--main-button-text": "#f1f6f2",
    },
    reset
  );
}

const khakiLight = document.getElementById("KhakiLight");
khakiLight.addEventListener("click", KhakiLight);
async function KhakiLight() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#898001",
      "ColorMap--accent-color-hover": "#696700",
      "ColorMap--butterfly-icon": "#897e00",
      "ColorMap--background": "#fff",
      "ColorMap--alt-text-background": "#fff",
      "ColorMap--content-warnings": "#f5f5f3",
      "ColorMap--content-warnings-hover": "#e9e4de",
      "ColorMap--text-primary": "#0a0a02",
      "ColorMap--text-secondary": "#575429",
      "ColorMap--border-color": "#dbdcce",
      "ColorMap--main-button-text": "#0b0b03",
    },
    reset
  );
}

const khakiDim = document.getElementById("KhakiDim");
khakiDim.addEventListener("click", KhakiDim);
async function KhakiDim() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#918900",
      "ColorMap--accent-color-hover": "#a5a301",
      "ColorMap--butterfly-icon": "#908a00",
      "ColorMap--background": "#1c1b07",
      "ColorMap--alt-text-background": "#1c1b07",
      "ColorMap--content-warnings": "#27250e",
      "ColorMap--content-warnings-hover": "#29250a",
      "ColorMap--text-primary": "#f6f6f4",
      "ColorMap--text-secondary": "#bfbea2",
      "ColorMap--border-color": "#3e3c16",
      "ColorMap--main-button-text": "#f6f6f4",
    },
    reset
  );
}

const khakiDark = document.getElementById("KhakiDark");
khakiDark.addEventListener("click", KhakiDark);
async function KhakiDark() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#8c7e01",
      "ColorMap--accent-color-hover": "#9c9600",
      "ColorMap--butterfly-icon": "#877d01",
      "ColorMap--background": "#000000",
      "ColorMap--alt-text-background": "#000000",
      "ColorMap--content-warnings": "#171806",
      "ColorMap--content-warnings-hover": "#24220d",
      "ColorMap--text-primary": "#f4f4f2",
      "ColorMap--text-secondary": "#9c9d75",
      "ColorMap--border-color": "#323113",
      "ColorMap--main-button-text": "#f5f5f3",
    },
    reset
  );
}

const taroccoLight = document.getElementById("TaroccoLight");
taroccoLight.addEventListener("click", TaroccoLight);
async function TaroccoLight() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#e64300",
      "ColorMap--accent-color-hover": "#b93706",
      "ColorMap--butterfly-icon": "#e74200",
      "ColorMap--background": "#ffffff",
      "ColorMap--alt-text-background": "#ffffff",
      "ColorMap--content-warnings": "#f4f4f2",
      "ColorMap--content-warnings-hover": "#b93706",
      "ColorMap--text-primary": "#0e0906",
      "ColorMap--text-secondary": "#664a34",
      "ColorMap--border-color": "#e3dad1",
      "ColorMap--main-button-text": "#0e0906",
    },
    reset
  );
}

const taroccoDim = document.getElementById("TaroccoDim");
taroccoDim.addEventListener("click", TaroccoDim);
async function TaroccoDim() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#e75700",
      "ColorMap--accent-color-hover": "#eb7e00",
      "ColorMap--butterfly-icon": "#e65700",
      "ColorMap--background": "#21170d",
      "ColorMap--alt-text-background": "#21170d",
      "ColorMap--content-warnings": "#311f11",
      "ColorMap--content-warnings-hover": "#2f1f12",
      "ColorMap--text-primary": "#f5f4f2",
      "ColorMap--text-secondary": "#c9b7a9",
      "ColorMap--border-color": "#4d351d",
      "ColorMap--main-button-text": "#f7f3f2",
    },
    reset
  );
}

const taroccoDark = document.getElementById("TaroccoDark");
taroccoDark.addEventListener("click", TaroccoDark);
async function TaroccoDark() {
  browserApi.storage.local.set(
    {
      "ColorMap--accent-color": "#e74200",
      "ColorMap--accent-color-hover": "#e76c02",
      "ColorMap--butterfly-icon": "#e64300",
      "ColorMap--background": "#000000",
      "ColorMap--alt-text-background": "#000000",
      "ColorMap--content-warnings": "#1c150b",
      "ColorMap--content-warnings-hover": "#2d1f16",
      "ColorMap--text-primary": "#f4f3f1",
      "ColorMap--text-secondary": "#ad957d",
      "ColorMap--border-color": "#3c291a",
      "ColorMap--main-button-text": "#f6f5f3",
    },
    reset
  );
}

// #endregion
// #endregion
