# Prueba de punta a punta del backend de tickets (modo AUTH_MODE=dev).
# Cubre los tres tipos de ticket (solicitud, requerimiento, incidente) y la regla del paso final.
# Uso (con el backend corriendo en otra terminal, contra el Supabase de DESARROLLO):
#   powershell -ExecutionPolicy Bypass -File .\scripts\probar-tickets.ps1 -Sol "ID-SOLICITANTE" -Adm "ID-ADMIN"
# Para una prueba mas completa (seguridad, banco, inventario) usa: node scripts/probar-api.mjs
param(
  [Parameter(Mandatory = $true)][string]$Sol,
  [Parameter(Mandatory = $true)][string]$Adm,
  [string]$Base = "http://localhost:3001/api"
)

function Llamar($Metodo, $Ruta, $Usuario, $Cuerpo = $null) {
  $params = @{
    Method  = $Metodo
    Uri     = "$Base$Ruta"
    Headers = @{ "x-usuario-id" = $Usuario }
  }
  if ($Cuerpo) {
    $params.ContentType = "application/json"
    $params.Body = [System.Text.Encoding]::UTF8.GetBytes(($Cuerpo | ConvertTo-Json -Depth 5))
  }
  try {
    Invoke-RestMethod @params
  } catch {
    $codigo = $null
    if ($_.Exception.Response) { $codigo = [int]$_.Exception.Response.StatusCode }
    $detalle = $_.ErrorDetails.Message
    if (-not $detalle) { $detalle = $_.Exception.Message }
    Write-Host "  -> Respuesta de error ($codigo): $detalle" -ForegroundColor Yellow
  }
}

function Paso($texto) { Write-Host "`n=== $texto ===" -ForegroundColor Cyan }

Paso "1. Solicitante crea una SOLICITUD"
$solicitud = Llamar "Post" "/tickets" $Sol @{
  tipo    = "solicitud"
  valores = @{
    ods         = "QA-ODS-1001"
    cw          = "QA-CW-2002"
    descripcion = "Crear usuario para un ingeniero nuevo"
  }
}
if (-not $solicitud) { Write-Host "No se pudo crear el ticket. Se detiene la prueba." -ForegroundColor Red; exit 1 }
$solicitud | Format-List id, tipo, estado, titulo, urgencia

Paso "2. Solicitante crea un REQUERIMIENTO"
Llamar "Post" "/tickets" $Sol @{
  tipo    = "requerimiento"
  valores = @{
    requerimiento = "QA acceso a una carpeta compartida"
    urgencia      = "media"
    descripcion   = "Necesito permisos de lectura"
  }
} | Format-List id, tipo, estado, titulo, urgencia

Paso "3. Solicitante crea un INCIDENTE"
$ticket = Llamar "Post" "/tickets" $Sol @{
  tipo    = "incidente"
  valores = @{
    incidente   = "QA impresora sin respuesta"
    urgencia    = "alta"
    descripcion = "La impresora del piso 2 no responde"
  }
}
if (-not $ticket) { Write-Host "No se pudo crear el incidente. Se detiene la prueba." -ForegroundColor Red; exit 1 }
$ticket | Format-List id, tipo, estado, titulo, urgencia
$id = $ticket.id

Paso "4. Solicitante ve SUS tickets"
Llamar "Get" "/tickets/mios" $Sol | Format-Table id, tipo, estado, titulo

Paso "5. Admin ve TODOS los tickets"
Llamar "Get" "/tickets" $Adm | Format-Table id, tipo, estado, titulo

Paso "6. Solicitante intenta ver todos (debe dar 403)"
Llamar "Get" "/tickets" $Sol | Out-Null

Paso "7. Requerimiento SIN urgencia (debe dar 400)"
Llamar "Post" "/tickets" $Sol @{
  tipo    = "requerimiento"
  valores = @{
    requerimiento = "Sin urgencia"
    descripcion   = "Prueba de validacion"
  }
} | Out-Null

Paso "8. Tipo que ya no existe: tecnico (debe dar 400)"
Llamar "Post" "/tickets" $Sol @{ tipo = "tecnico"; valores = @{ descripcion = "x" } } | Out-Null

Paso "9. Admin acepta el ticket $id"
Llamar "Post" "/tickets/$id/asignar" $Adm | Format-List id, estado

Paso "10. Aceptarlo otra vez (debe dar 409)"
Llamar "Post" "/tickets/$id/asignar" $Adm | Out-Null

Paso "11. Admin lo pasa a en_proceso"
Llamar "Patch" "/tickets/$id/estado" $Adm @{ estado = "en_proceso" } | Format-List id, estado

Paso "12. Finalizar SIN paso final (debe dar 422)"
Llamar "Patch" "/tickets/$id/estado" $Adm @{ estado = "finalizado" } | Out-Null

Paso "13. Admin registra un paso"
Llamar "Post" "/tickets/$id/pasos" $Adm @{ detalle = "Revise el cable y cambie el toner" } | Out-Null

Paso "14. Admin lo finaliza (ya hay un paso registrado)"
Llamar "Patch" "/tickets/$id/estado" $Adm @{ estado = "finalizado" } | Format-List id, estado, finalizado_en

Paso "15. Detalle con historial"
$detalle = Llamar "Get" "/tickets/$id" $Adm
if ($detalle) {
  $detalle.ticket | Format-List id, estado, titulo
  $detalle.eventos | Format-Table creado_en, tipo, detalle
}

Write-Host "`nPrueba terminada. Los tickets 'QA ...' quedan en el entorno de desarrollo." -ForegroundColor Green
