// AI ya majaribio. API key ikipatikana, badilisha faili hili tu liite server yako.
const SIZES = { '1:1': [800, 800], '16:9': [960, 540], '9:16': [540, 960], '4:3': [800, 600], '21:9': [1050, 450] }

export async function generateMock({ prompt, ratio = '16:9', count = 1 }) {
  await new Promise(resolve => setTimeout(resolve, 1500))
  const [w, h] = SIZES[ratio] || SIZES['16:9']
  const text = prompt.slice(0, 40).replace(/[<>&"']/g, ' ')
  const stamp = Date.now()
  return Array.from({ length: count }, (_, i) => {
    const hue = (stamp / 7 + i * 70) % 360
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="hsl(${hue},55%,22%)"/><g fill="#fff" font-family="sans-serif" text-anchor="middle"><text x="50%" y="45%" font-size="34">MFANO WA MAJARIBIO</text><text x="50%" y="58%" font-size="22">${text}</text></g></svg>`
    return { id: `${stamp}-${i}`, name: `Mfano ${i + 1}`, url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` }
  })
}
