export function confirmClose(name: string): boolean {
  return confirm(
    `¿Marcar «${name}» como cerrado? Le va a aparecer a todo el mundo como «no te desplaces».`,
  );
}
