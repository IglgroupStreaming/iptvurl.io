# 📺 TV Channel Reader - Web

Una aplicación web completa para leer, verificar y gestionar listas de canales de TV en formato M3U.

## 🎯 Características

- ✅ **Carga de listas M3U** desde URL o archivo local
- 🔍 **Verificación de canales** en tiempo real
- 📊 **Estadísticas detalladas** (total, activos, inactivos, grupos)
- 🎯 **Filtros avanzados** por grupo, estado y búsqueda
- 💾 **Exportación** a M3U (solo activos) y JSON
- 🖥️ **Interfaz responsive** que funciona en todos los dispositivos
- ⚡ **Rendimiento optimizado** con verificación en lotes

## 🚀 Cómo usarlo

### Opción 1: Usar online (recomendado)

1. Abre el archivo `index.html` en tu navegador
2. La lista de ejemplo se cargará automáticamente
3. Usa los botones para verificar y exportar

### Opción 2: Usar con Live Server (VS Code)

1. Instala la extensión "Live Server" en VS Code
2. Haz clic derecho en `index.html` → "Open with Live Server"

### Opción 3: Subir a GitHub Pages

1. Sube todos los archivos a un repositorio de GitHub
2. Ve a Settings → Pages
3. Selecciona la rama y carpeta
4. Accede a tu-app.github.io/nombre-repo

## 📖 Guía de uso

### 1. Cargar lista M3U

**Desde URL:**
- Pega la URL de una lista M3U
- Haz clic en "Cargar desde URL"

**Desde archivo:**
- Haz clic en "Seleccionar archivo M3U"
- Elige tu archivo .m3u o .m3u8

### 2. Verificar canales

- Haz clic en "🔍 Verificar Canales"
- Espera a que se complete el proceso
- Verás los resultados en la tabla

### 3. Filtrar resultados

- **Grupo**: Selecciona un grupo específico
- **Estado**: Filtra por activos/inactivos
- **Búsqueda**: Busca por nombre de canal

### 4. Exportar

- **Exportar Activos**: Genera un archivo M3U con solo canales activos
- **Exportar a JSON**: Guarda todos los datos en formato JSON

## 📋 Formatos soportados

### Entrada
- M3U (archivos .m3u)
- M3U8 (archivos .m3u8)
- URLs de listas M3U

### Salida
- M3U (canales activos)
- JSON (datos completos)

## 🎨 Personalización

Puedes modificar los estilos en `style.css`:

```css
:root {
    --primary: #4CAF50;      /* Color principal */
    --secondary: #2196F3;    /* Color secundario */
    --background: #f4f6f8;   /* Fondo */
    /* ... más variables */
}