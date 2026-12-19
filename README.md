# Mi SAN · Ruleta de turnos

Ruleta animada para sortear los turnos de un SAN.

- **Ruleta doble:** el aro exterior elige al participante y el interior su número.
  Un nombre o número que ya salió no vuelve a salir (con 10 participantes hay 10 números, del 1 al 10).
- **Plan quincenal:** pagos los días **15 y 30** de cada mes (en febrero, el último día del mes).
  Por defecto la cuota es de **RD$ 2,000** por quincena; con 10 participantes, cada turno recibe **RD$ 20,000**.
- **PDF:** fecha de inicio, orden de turnos con la fecha en que cobra cada quien y una hoja de
  control de pagos para marcar cada quincena.
- También copia el resultado para WhatsApp.

El azar usa Web Crypto con muestreo por rechazo (sin sesgo). El resultado de cada giro se guarda
antes de la animación, así que recargar la página no permite repetir un giro.
Los datos se guardan solo en el navegador. La app no procesa dinero.

## Uso local
Abre `index.html` en un navegador moderno. No requiere instalación ni servidor.

## Pruebas
```
node test.cjs
```

## Publicación en GitHub Pages
El flujo `.github/workflows/pages.yml` publica el sitio en cada push a `project` (o `main`).
Activa una vez: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Licencias
`vendor/` incluye [jsPDF](https://github.com/parallax/jsPDF) y
[jsPDF-AutoTable](https://github.com/simonbengtsson/jsPDF-AutoTable), ambos con licencia MIT.
