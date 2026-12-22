import makeQr from 'qrcode-generator';
import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

type Props = { value: string; size: number };

/** QR en SVG: un solo Path con todos los módulos oscuros, sobre fondo blanco con margen de 4 módulos. */
export function QrCode({ value, size }: Props) {
  const { path, count } = useMemo(() => {
    const qr = makeQr(0, 'M'); // 0 = tamaño automático según el texto
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
      }
    }
    return { path: d, count: n + 8 };
  }, [value]);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`} accessibilityLabel={`Código QR: ${value}`}>
      <Rect width={count} height={count} fill="#FFFFFF" />
      <Path d={path} fill="#000000" />
    </Svg>
  );
}
