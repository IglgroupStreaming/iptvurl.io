/**
 * TV Channel Reader - Aplicación Web
 * Lee y procesa listas M3U de canales de TV
 */

// Estado global
let appState = {
    channels: [],
    filteredChannels: [],
    isChecking: false,
    progress: 0,
    groups: new Set(),
    stats: {
        total: 0,
        active: 0,
        inactive: 0,
        groups: 0
    }
};

// ============================================
// FUNCIONES PRINCIPALES
// ============================================

/**
 * Carga una lista M3U desde una URL
 */
async function loadFromURL() {
    const urlInput = document.getElementById('urlInput');
    const url = urlInput.value.trim();

    if (!url) {
        showNotification('Por favor ingresa una URL válida', 'error');
        return;
    }

    try {
        showLoading('Cargando lista desde URL...');
        
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }
        
        const content = await response.text();
        processM3UContent(content);
        
        hideLoading();
        showNotification(`✅ Lista cargada: ${appState.channels.length} canales encontrados`, 'success');
        
    } catch (error) {
        hideLoading();
        showNotification(`❌ Error al cargar: ${error.message}`, 'error');
        console.error('Error:', error);
    }
}

/**
 * Carga una lista M3U desde un archivo local
 */
function loadFromFile(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const content = e.target.result;
            processM3UContent(content);
            showNotification(`✅ Archivo cargado: ${appState.channels.length} canales encontrados`, 'success');
        } catch (error) {
            showNotification(`❌ Error al leer el archivo: ${error.message}`, 'error');
        }
    };
    reader.readAsText(file);
}

/**
 * Procesa el contenido M3U
 */
function processM3UContent(content) {
    const lines = content.split('\n');
    const channels = [];
    let currentChannel = {};

    for (let line of lines) {
        line = line.trim();
        
        if (!line) continue;
        
        if (line.startsWith('#EXTINF')) {
            // Extraer metadata
            currentChannel = parseEXTINF(line);
        } else if (line.startsWith('#')) {
            // Otras líneas de comentario, ignorar
            continue;
        } else {
            // URL del stream
            if (Object.keys(currentChannel).length > 0) {
                currentChannel.url = line;
                currentChannel.urlType = getURLType(line);
                currentChannel.id = generateId();
                channels.push({...currentChannel});
                currentChannel = {};
            }
        }
    }

    // Actualizar estado
    appState.channels = channels;
    appState.filteredChannels = [...channels];
    appState.groups = new Set(channels.map(c => c.group).filter(g => g));
    
    // Actualizar UI
    updateUI();
}

/**
 * Parsea una línea #EXTINF
 */
function parseEXTINF(line) {
    const channel = {
        name: 'Sin nombre',
        group: 'Sin grupo',
        logo: '',
        tvgId: '',
        tvgName: '',
        channelNumber: ''
    };

    // Extraer nombre
    const nameMatch = line.match(/,([^,]+)$/);
    if (nameMatch) {
        channel.name = nameMatch[1].trim();
    }

    // Extraer logo
    const logoMatch = line.match(/tvg-logo="([^"]+)"/);
    if (logoMatch) {
        channel.logo = logoMatch[1];
    }

    // Extraer grupo
    const groupMatch = line.match(/group-title="([^"]+)"/);
    if (groupMatch) {
        channel.group = groupMatch[1];
    }

    // Extraer tvg-id
    const tvgIdMatch = line.match(/tvg-id="([^"]+)"/);
    if (tvgIdMatch) {
        channel.tvgId = tvgIdMatch[1];
    }

    // Extraer tvg-name
    const tvgNameMatch = line.match(/tvg-name="([^"]+)"/);
    if (tvgNameMatch) {
        channel.tvgName = tvgNameMatch[1];
    }

    // Extraer número de canal
    const chnoMatch = line.match(/tvg-chno="([^"]+)"/);
    if (chnoMatch) {
        channel.channelNumber = chnoMatch[1];
    }

    return channel;
}

/**
 * Determina el tipo de URL
 */
function getURLType(url) {
    const lower = url.toLowerCase();
    if (lower.includes('.m3u8')) return 'HLS';
    if (lower.includes('.ts')) return 'TS';
    if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'YouTube';
    return 'HTTP';
}

/**
 * Genera un ID único para cada canal
 */
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// ============================================
// VERIFICACIÓN DE CANALES
// ============================================

/**
 * Verifica todos los canales
 */
async function checkAllChannels() {
    if (appState.isChecking) return;
    if (appState.channels.length === 0) {
        showNotification('Primero carga una lista de canales', 'warning');
        return;
    }

    appState.isChecking = true;
    document.querySelector('.btn-success').disabled = true;
    
    // Mostrar barra de progreso
    const progressContainer = document.getElementById('progressContainer');
    progressContainer.style.display = 'block';
    
    const total = appState.channels.length;
    let checked = 0;
    let active = 0;
    let inactive = 0;

    // Verificar en lotes de 10 para no sobrecargar
    const batchSize = 10;
    const batches = Math.ceil(total / batchSize);

    for (let i = 0; i < batches; i++) {
        const start = i * batchSize;
        const end = Math.min(start + batchSize, total);
        const batch = appState.channels.slice(start, end);

        // Verificar cada canal en el lote
        const promises = batch.map(channel => checkChannel(channel));
        const results = await Promise.all(promises);

        // Actualizar resultados
        results.forEach(result => {
            checked++;
            if (result.status === 'active' || result.status === 'maybe_active') {
                active++;
            } else {
                inactive++;
            }
            
            // Actualizar barra de progreso
            const progress = (checked / total) * 100;
            updateProgress(progress, `${checked}/${total} canales`);
        });
    }

    // Actualizar estadísticas
    appState.stats.total = total;
    appState.stats.active = active;
    appState.stats.inactive = inactive;
    appState.stats.groups = appState.groups.size;

    // Actualizar UI
    updateStats();
    renderChannels();
    
    // Ocultar barra de progreso
    setTimeout(() => {
        document.getElementById('progressContainer').style.display = 'none';
    }, 2000);

    appState.isChecking = false;
    document.querySelector('.btn-success').disabled = false;
    
    showNotification(`✅ Verificación completada: ${active} canales activos de ${total}`, 'success');
}

/**
 * Verifica un canal individual
 */
async function checkChannel(channel) {
    try {
        // Actualizar estado a "verificando"
        channel.status = 'checking';
        channel.statusText = '⏳ Verificando...';
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        const response = await fetch(channel.url, {
            method: 'HEAD',
            signal: controller.signal,
            mode: 'no-cors'
        });

        clearTimeout(timeoutId);

        // Determinar estado
        if (response.status === 200 || response.status === 0) {
            const contentType = response.headers.get('content-type') || '';
            if (contentType.includes('video') || contentType.includes('application/vnd.apple.mpegurl')) {
                channel.status = 'active';
                channel.statusText = '✅ Activo';
            } else {
                channel.status = 'maybe_active';
                channel.statusText = '🟡 Posible';
            }
        } else {
            channel.status = 'inactive';
            channel.statusText = '❌ Inactivo';
        }
    } catch (error) {
        if (error.name === 'AbortError') {
            channel.status = 'timeout';
            channel.statusText = '⏰ Timeout';
        } else {
            channel.status = 'error';
            channel.statusText = '⚠️ Error';
        }
    }

    return channel;
}

// ============================================
// EXPORTACIÓN
// ============================================

/**
 * Exporta canales activos a M3U
 */
function exportActiveChannels() {
    const active = appState.channels.filter(c => c.status === 'active' || c.status === 'maybe_active');
    
    if (active.length === 0) {
        showNotification('No hay canales activos para exportar', 'warning');
        return;
    }

    let content = '#EXTM3U\n';
    content += `# Playlist generada el ${new Date().toLocaleString()}\n`;
    content += `# Total de canales activos: ${active.length}\n\n`;

    active.forEach(channel => {
        let line = '#EXTINF:-1';
        if (channel.tvgId) line += ` tvg-id="${channel.tvgId}"`;
        if (channel.logo) line += ` tvg-logo="${channel.logo}"`;
        if (channel.group) line += ` group-title="${channel.group}"`;
        if (channel.channelNumber) line += ` tvg-chno="${channel.channelNumber}"`;
        line += `,${channel.name}\n`;
        line += `${channel.url}\n`;
        content += line;
    });

    // Descargar archivo
    downloadFile(content, 'canales_activos.m3u', 'application/x-mpegurl');
    showNotification(`✅ Exportados ${active.length} canales activos a M3U`, 'success');
}

/**
 * Exporta todos los canales a JSON
 */
function exportToJSON() {
    if (appState.channels.length === 0) {
        showNotification('No hay canales para exportar', 'warning');
        return;
    }

    const data = {
        timestamp: new Date().toISOString(),
        stats: appState.stats,
        groups: Array.from(appState.groups),
        channels: appState.channels
    };

    const json = JSON.stringify(data, null, 2);
    downloadFile(json, 'canales.json', 'application/json');
    showNotification('✅ Datos exportados a JSON', 'success');
}

/**
 * Descarga un archivo
 */
function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ============================================
// FILTRADO
// ============================================

/**
 * Aplica filtros a la lista de canales
 */
function applyFilters() {
    const groupFilter = document.getElementById('groupFilter').value;
    const statusFilter = document.getElementById('statusFilter').value;
    const searchFilter = document.getElementById('searchFilter').value.toLowerCase();

    let filtered = [...appState.channels];

    // Filtrar por grupo
    if (groupFilter !== 'all') {
        filtered = filtered.filter(c => c.group === groupFilter);
    }

    // Filtrar por estado
    if (statusFilter === 'active') {
        filtered = filtered.filter(c => c.status === 'active' || c.status === 'maybe_active');
    } else if (statusFilter === 'inactive') {
        filtered = filtered.filter(c => c.status === 'inactive' || c.status === 'timeout' || c.status === 'error');
    }

    // Filtrar por búsqueda
    if (searchFilter) {
        filtered = filtered.filter(c => 
            c.name.toLowerCase().includes(searchFilter) ||
            c.group.toLowerCase().includes(searchFilter)
        );
    }

    appState.filteredChannels = filtered;
    renderChannels();
}

// ============================================
// UI UPDATES
// ============================================

/**
 * Actualiza toda la interfaz después de cargar canales
 */
function updateUI() {
    // Mostrar secciones
    document.getElementById('statsSection').style.display = 'block';
    document.getElementById('controlsSection').style.display = 'block';
    document.getElementById('filtersSection').style.display = 'block';
    document.getElementById('channelsSection').style.display = 'block';

    // Actualizar grupos en filtro
    const groupFilter = document.getElementById('groupFilter');
    groupFilter.innerHTML = '<option value="all">Todos los grupos</option>';
    appState.groups.forEach(group => {
        const option = document.createElement('option');
        option.value = group;
        option.textContent = group;
        groupFilter.appendChild(option);
    });

    // Actualizar estadísticas
    appState.stats.total = appState.channels.length;
    appState.stats.groups = appState.groups.size;
    updateStats();

    // Renderizar canales
    renderChannels();
}

/**
 * Actualiza las estadísticas
 */
function updateStats() {
    document.getElementById('totalChannels').textContent = appState.stats.total;
    document.getElementById('activeChannels').textContent = appState.stats.active;
    document.getElementById('inactiveChannels').textContent = appState.stats.inactive;
    document.getElementById('groupCount').textContent = appState.stats.groups;
}

/**
 * Renderiza la lista de canales
 */
function renderChannels() {
    const tbody = document.getElementById('channelsBody');
    const channels = appState.filteredChannels;

    tbody.innerHTML = '';
    document.getElementById('channelsCount').textContent = `${channels.length} canales`;

    if (channels.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 40px; color: #999;">
                    No hay canales que coincidan con los filtros
                </td>
            </tr>
        `;
        return;
    }

    channels.forEach((channel, index) => {
        const tr = document.createElement('tr');
        
        // Estado
        const statusClass = getStatusClass(channel.status);
        const statusText = channel.statusText || '❓ Desconocido';

        tr.innerHTML = `
            <td>${index + 1}</td>
            <td>
                ${channel.logo ? `<img src="${channel.logo}" alt="logo" style="width: 24px; height: 24px; vertical-align: middle; margin-right: 8px; object-fit: contain;" onerror="this.style.display='none'">` : ''}
                <span>${channel.name}</span>
            </td>
            <td>${channel.group || 'Sin grupo'}</td>
            <td><span class="url-type-badge">${channel.urlType || 'HTTP'}</span></td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td>
                <button class="action-btn test" onclick="testChannel('${channel.id}')">▶️ Probar</button>
                <button class="action-btn test" onclick="copyUrl('${channel.id}')">📋 Copiar</button>
            </td>
        `;

        tbody.appendChild(tr);
    });
}

/**
 * Obtiene la clase CSS para el estado
 */
function getStatusClass(status) {
    switch (status) {
        case 'active':
        case 'maybe_active':
            return 'status-active';
        case 'inactive':
        case 'timeout':
        case 'error':
            return 'status-inactive';
        case 'checking':
            return 'status-checking';
        default:
            return 'status-unknown';
    }
}

/**
 * Actualiza la barra de progreso
 */
function updateProgress(value, text) {
    const progressBar = document.getElementById('progressBar');
    const progressText = document.getElementById('progressText');
    
    progressBar.style.width = `${value}%`;
    progressText.textContent = text || `${Math.round(value)}%`;
}

// ============================================
// UTILIDADES
// ============================================

/**
 * Prueba un canal individual
 */
async function testChannel(channelId) {
    const channel = appState.channels.find(c => c.id === channelId);
    if (!channel) return;

    showNotification(`Verificando: ${channel.name}...`, 'info');
    
    await checkChannel(channel);
    renderChannels();
    
    const status = channel.status === 'active' || channel.status === 'maybe_active' ? 'activo' : 'inactivo';
    showNotification(`📺 ${channel.name}: ${status}`, channel.status === 'active' ? 'success' : 'error');
}

/**
 * Copia la URL de un canal
 */
function copyUrl(channelId) {
    const channel = appState.channels.find(c => c.id === channelId);
    if (!channel) return;

    navigator.clipboard.writeText(channel.url).then(() => {
        showNotification('✅ URL copiada al portapapeles', 'success');
    }).catch(() => {
        // Fallback
        const textarea = document.createElement('textarea');
        textarea.value = channel.url;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        showNotification('✅ URL copiada al portapapeles', 'success');
    });
}

/**
 * Reinicia la aplicación
 */
function resetAll() {
    if (appState.isChecking) return;
    
    if (!confirm('¿Estás seguro de que quieres reiniciar? Se perderán todos los datos.')) {
        return;
    }

    appState.channels = [];
    appState.filteredChannels = [];
    appState.groups = new Set();
    appState.stats = { total: 0, active: 0, inactive: 0, groups: 0 };
    
    document.getElementById('statsSection').style.display = 'none';
    document.getElementById('controlsSection').style.display = 'none';
    document.getElementById('filtersSection').style.display = 'none';
    document.getElementById('channelsSection').style.display = 'none';
    document.getElementById('progressContainer').style.display = 'none';
    document.getElementById('channelsBody').innerHTML = '';
    
    showNotification('🔄 Aplicación reiniciada', 'info');
}

/**
 * Muestra una notificación
 */
function showNotification(message, type = 'info') {
    const colors = {
        success: '#d4edda',
        error: '#f8d7da',
        warning: '#fff3cd',
        info: '#d1ecf1'
    };

    const textColors = {
        success: '#155724',
        error: '#721c24',
        warning: '#856404',
        info: '#0c5460'
    };

    const notification = document.createElement('div');
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 25px;
        background: ${colors[type] || colors.info};
        color: ${textColors[type] || textColors.info};
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 1000;
        max-width: 400px;
        animation: slideIn 0.5s ease;
        font-weight: 500;
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transition = 'opacity 0.5s ease';
        setTimeout(() => notification.remove(), 500);
    }, 5000);
}

/**
 * Muestra un mensaje de carga
 */
function showLoading(message) {
    showNotification(`⏳ ${message}`, 'info');
}

/**
 * Oculta el mensaje de carga
 */
function hideLoading() {
    // No hace nada específico, las notificaciones se auto-eliminan
}

// ============================================
// INICIALIZACIÓN
// ============================================

// Añadir estilos para animación
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
`;
document.head.appendChild(style);

// Cargar lista de ejemplo al iniciar
document.addEventListener('DOMContentLoaded', () => {
    // Cargar automáticamente la lista de ejemplo
    setTimeout(() => {
        loadFromURL();
    }, 500);
});

console.log('📺 TV Channel Reader Web v1.0 cargado correctamente');
console.log('💡 Usa la función loadFromURL() para cargar una lista M3U');