# Prueba de punta a punta del backend de tickets (modo AUTH_MODE=dev).
# Uso (con el backend corriendo en otra terminal):
#   powershell -ExecutionPolicy Bypass -File .\scripts\probar-tickets.ps1 -Sol "ID-SOLICITANTE" -Adm "ID-ADMIN"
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
    $detalle = $_.ErrorDetails.Message
    if (-not $detalle) { $detalle = $_.Exception.Message }
    Write-Host "  -> Respuesta de error: $detalle" -ForegroundColor Yellow
  }
}

function Paso($texto) { Write-Host "`n=== $texto ===" -ForegroundColor Cyan }

Paso "1. Solicitante crea un ticket tecnico"
$ticket = Llamar "Post" "/tickets" $Sol @{
  tipo    = "tecnico"
  valores = @{
    solicitante   = "Juan Perez"
    requerimiento = "Impresora sin respuesta"
    urgencia      = "alta"
    descripcion   = "La impresora del piso 2 no responde"
  }
}
if (-not $ticket) { Write-Host "No se pudo crear el ticket. Se detiene la prueba." -ForegroundColor Red; exit 1 }
$ticket | Format-List id, tipo, estado, titulo, urgencia
$id = $ticket.id

Paso "2. Solicitante crea un ticket administrativo"
Llamar "Post" "/tickets" $Sol @{
  tipo    = "administrativo"
  valores = @{
    ods         = "ODS-1001"
    cw          = "CW-2002"
    descripcion = "Crear usuario para un ingeniero nuevo"
  }
} | Format-List id, tipo, estado, titulo

Paso "3. Solicitante ve SUS tickets"
Llamar "Get" "/tickets/mios" $Sol | Format-Table id, tipo, estado, titulo

Paso "4. Admin ve TODOS los tickets"
Llamar "Get" "/tickets" $Adm | Format-Table id, tipo, estado, titulo

Paso "5. Solicitante intenta ver todos (debe dar 403)"
Llamar "Get" "/tickets" $Sol | Out-Null

Paso "6. Ticket tecnico SIN urgencia (debe dar 400)"
Llamar "Post" "/tickets" $Sol @{
  tipo    = "tecnico"
  valores = @{
    solicitante   = "Juan Perez"
    requerimiento = "Sin urgencia"
    descripcion   = "Prueba de validacion"
  }
} | Out-Null

Paso "7. Admin acepta el ticket $id"
Llamar "Post" "/tickets/$id/asignar" $Adm | Format-List id, estado

Paso "8. Aceptarlo otra vez (debe dar 409)"
Llamar "Post" "/tickets/$id/asignar" $Adm | Out-Null

Paso "9. Admin lo pasa a en_proceso"
Llamar "Patch" "/tickets/$id/estado" $Adm @{ estado = "en_proceso" } | Format-List id, estado

Paso "10. Admin registra un paso"
Llamar "Post" "/tickets/$id/pasos" $Adm @{ detalle = "Revise el cable y cambie el toner" } | Out-Null

Paso "11. Admin lo finaliza"
Llamar "Patch" "/tickets/$id/estado" $Adm @{ estado = "finalizado" } | Format-List id, estado, finalizado_en

Paso "12. Detalle con historial"
$detalle = Llamar "Get" "/tickets/$id" $Adm
if ($detalle) {
  $detalle.ticket | Format-List id, estado, titulo
  $detalle.eventos | Format-Table creado_en, tipo, detalle
}

Write-Host "`nPrueba terminada." -ForegroundColor Green
