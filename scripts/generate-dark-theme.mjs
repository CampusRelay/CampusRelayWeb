import fs from 'node:fs'
import path from 'node:path'
import postcss from 'postcss'

const rootDir = process.cwd()
const sourceFiles = ['src/style.css', 'src/views/ChangelogView.vue', 'src/views/SchoolManage.vue', 'src/components/TurnstileWidget.vue']
const cssSources = []
for (const file of sourceFiles) {
  const text = fs.readFileSync(path.join(rootDir, file), 'utf8')
  if (file.endsWith('.css')) cssSources.push(text)
  else for (const match of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) cssSources.push(match[1])
}
const combined = cssSources.join('\n')
const root = postcss.parse(combined)

function clamp(v, min, max) { return Math.min(max, Math.max(min, v)) }
function parseHex(hex) {
  const h = hex.replace('#', '')
  const full = h.length <= 4 ? h.split('').map((x) => x + x).join('') : h
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)]
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  let h = 0, s = 0; const l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h /= 6
  }
  return [h, s, l]
}
function hslToRgb(h, s, l) {
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v] }
  const hue2rgb = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q
  return [Math.round(hue2rgb(p, q, h + 1 / 3) * 255), Math.round(hue2rgb(p, q, h) * 255), Math.round(hue2rgb(p, q, h - 1 / 3) * 255)]
}
function toCss(rgb, alpha) {
  if (alpha !== undefined && alpha < 0.999) return 'rgba(' + rgb.join(', ') + ', ' + Number(alpha.toFixed(3)) + ')'
  return '#' + rgb.map((x) => x.toString(16).padStart(2, '0')).join('')
}
function isText(prop) { return prop === 'color' || prop === 'fill' || prop === 'stroke' || prop === 'caret-color' || prop.includes('text-decoration') }
function isBorder(prop) { return prop.includes('border') || prop.includes('outline') || prop.includes('column-rule') }
function mapColor(r, g, b, prop, alpha) {
  const [h, s, l] = rgbToHsl(r, g, b)
  const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255
  const neutral = chroma < 0.055
  if (alpha === 0) return toCss([r, g, b], alpha)
  let H = h, S = s, L = l
  if (isText(prop)) {
    if (l < 0.42) { S = Math.min(s, 0.22); L = 0.9 }
    else if (neutral || s < 0.16) { L = l > 0.78 ? 0.92 : l > 0.5 ? 0.76 : 0.86 }
    else { S = Math.min(0.9, Math.max(s, 0.55)); L = clamp(l + 0.12, 0.62, 0.84) }
  } else if (isBorder(prop)) {
    if (l > 0.72) { S = Math.min(s, 0.35); L = 0.27 }
    else if (s > 0.25) { S = Math.min(0.8, Math.max(s, 0.5)); L = clamp(l, 0.46, 0.72) }
    else { L = clamp(l, 0.34, 0.5) }
  } else if (prop.startsWith('background') || prop === 'fill' || prop === 'stroke') {
    if (l >= 0.8) {
      if (neutral) { H = 220 / 360; S = 0.18; L = l >= 0.995 ? 0.16 : l >= 0.95 ? 0.105 : 0.13 }
      else { S = clamp(s, 0.22, 0.45); L = clamp(l - 0.76, 0.14, 0.22) }
    } else if (s >= 0.25) { S = Math.min(0.86, Math.max(s, 0.55)); L = clamp(l + 0.04, 0.48, 0.63) }
    else L = Math.min(l, 0.26)
  }
  return toCss(hslToRgb(H, S, L), alpha)
}
function transformValue(prop, value) {
  if (prop.includes('shadow')) return value
  return value
    .replace(/#[0-9a-fA-F]{3,8}\b/g, (hex) => mapColor(...parseHex(hex), prop))
    .replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/g, (_, r, g, b, a) => mapColor(+r, +g, +b, prop, a === undefined ? 1 : +a))
}
function darkSelector(selector) {
  return selector.split(',').map((part) => {
    const p = part.trim()
    if (!p || p === ':root' || p === 'html' || p.startsWith(':root[') || p.includes('html[data-theme')) return null
    return 'html[data-theme="dark"] ' + p
  }).filter(Boolean).join(', ')
}
function walk(container, wrappers = []) {
  const rules = []
  for (const node of container.nodes || []) {
    if (node.type === 'rule') {
      const selector = darkSelector(node.selector)
      if (!selector) continue
      const decls = []
      node.each((child) => {
        if (child.type !== 'decl') return
        const value = transformValue(child.prop.toLowerCase(), child.value)
        if (value !== child.value) decls.push(child.prop + ': ' + value + (child.important ? ' !important' : '') + ';')
      })
      if (decls.length) rules.push([selector, decls.join(' ')])
    } else if (node.type === 'atrule' && node.nodes && !/keyframes|font-face|supports/i.test(node.name)) {
      const inner = walk(node, wrappers)
      if (inner.length) rules.push([(wrappers.concat('@' + node.name + ' ' + node.params).join('\n')) + '\n' + inner.join('\n')]) // placeholder not used
    }
  }
  return rules
}
function render(container, wrapper = '') {
  const out = []
  for (const node of container.nodes || []) {
    if (node.type === 'rule') {
      const selector = darkSelector(node.selector)
      if (!selector) continue
      const decls = []
      node.each((child) => {
        if (child.type !== 'decl') return
        const value = transformValue(child.prop.toLowerCase(), child.value)
        if (value !== child.value) decls.push('  ' + child.prop + ': ' + value + (child.important ? ' !important' : '') + ';')
      })
      if (decls.length) out.push(selector + ' {\n' + decls.join('\n') + '\n}')
    } else if (node.type === 'atrule' && node.nodes && !/keyframes|font-face|supports/i.test(node.name)) {
      const inner = render(node, wrapper)
      if (inner) out.push('@' + node.name + ' ' + node.params + ' {\n' + inner + '\n}')
    }
  }
  return out.join('\n\n')
}
const base = ['/* 自动生成的深色主题覆盖，请执行 node scripts/generate-dark-theme.mjs 重新生成。 */', 'html[data-theme="dark"] {', '  color-scheme: dark;', '  --primary: #8795ff;', '  --primary-hover: #a4b0ff;', '  --text: #e6eef8;', '  --muted: #98a9bc;', '  --border: #283548;', '  --surface: #172130;', '  --green: #62d4a4;', '  --red: #ff8b8b;', '  --shadow: 0 8px 28px rgba(0, 0, 0, 0.3);', '  color: #e6eef8;', '  background: #0b111b;', '}', 'html[data-theme="dark"] body { background: #0b111b; color: #e6eef8; }', 'html[data-theme="dark"] option { background: #162233; color: #e6eef8; }', 'html[data-theme="dark"] input, html[data-theme="dark"] select, html[data-theme="dark"] textarea { color-scheme: dark; }', ''].join('\n')
const generated = render(root)
fs.writeFileSync(path.join(rootDir, 'src/dark.css'), base + '\n' + generated + '\n')
console.log('dark.css generated', generated.length, 'chars')