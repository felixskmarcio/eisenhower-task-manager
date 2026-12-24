/**
 * A cor da tag é escolhida pelo usuário e pode ser clara demais para texto. Ela fica no
 * ponto, no fundo e na borda; o texto usa uma versão escurecida do mesmo matiz.
 */
export const tagInk = (color: string) => `color-mix(in oklab, ${color} 40%, #0f172a)`;
export const tagTint = (color: string) => `color-mix(in srgb, ${color} 14%, #ffffff)`;
export const tagEdge = (color: string) => `color-mix(in oklab, ${color} 70%, #475569)`;

/** Preto ou branco, o que tiver mais contraste sobre a cor cheia (um dos dois sempre passa de 4,5:1). */
export const onTag = (hex: string): '#000' | '#fff' => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff';
};
