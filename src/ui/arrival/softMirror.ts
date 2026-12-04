import type { ArrivalFrame, ArrivalRenderer } from './arrivalRenderer.mjs';

export function createSoftMirror(canvas: HTMLCanvasElement): ArrivalRenderer | null {
  const context = canvas.getContext('2d');
  if (!context) return null;
  let width = 1;
  let height = 1;
  const resize = (wide: number, tall: number, ratio: number) => {
    width = wide;
    height = tall;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  const draw = ({ seconds, aimX, aimY, dolly, calm }: ArrivalFrame) => {
    context.fillStyle = '#070506';
    context.fillRect(0, 0, width, height);
    const vertical = Math.min(height * 0.37, width * 0.60);
    const horizontal = vertical * 0.67;
    const time = calm ? 0 : seconds;
    const light = 0.20 + Math.sin(time * 4.8) * 0.018;
    const flicker = context.createRadialGradient(width * 0.28, height * 0.73, 0, width * 0.42, height * 0.56, vertical * 1.6);
    flicker.addColorStop(0, `rgb(216 118 56 / ${String(light)})`);
    flicker.addColorStop(1, 'transparent');
    context.fillStyle = flicker;
    context.fillRect(0, 0, width, height);
    context.save();
    context.translate(width / 2 + aimX * horizontal * 0.06, height / 2 + aimY * vertical * 0.03);
    context.scale(1 + dolly * dolly * 4, 1 + dolly * dolly * 4);
    const silver = context.createLinearGradient(-horizontal, -vertical, horizontal, vertical);
    silver.addColorStop(0, '#513d2f');
    silver.addColorStop(0.24, '#140e12');
    silver.addColorStop(0.62, '#231d25');
    silver.addColorStop(1, '#0e0b10');
    context.beginPath();
    context.ellipse(0, 0, horizontal, vertical, 0, 0, Math.PI * 2);
    context.fillStyle = silver;
    context.fill();
    const rims = [0.98, 0.92, 0.88, 0.83];
    for (const inset of rims) {
      context.beginPath();
      context.ellipse(0, 0, horizontal * inset, vertical * inset, 0, 0, Math.PI * 2);
      context.lineWidth = vertical * 0.022;
      context.strokeStyle = inset > 0.9 ? '#78522f' : '#a8864f';
      context.stroke();
    }
    context.restore();
  };
  return { resize, draw, dispose: () => undefined };
}
