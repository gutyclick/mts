# Recordatorio de opinión en Trustpilot

Un único correo por cliente, tres días después de detectar que su eSIM ya consume datos. Como muchos viajeros compran semanas antes, no se cuenta solo desde la compra.

- Destinatario: el comprador. Solo pedidos reales pagados después de la activación y con la eSIM entregada.
- El consumo se consulta al proveedor cada 12 horas hasta detectar uso (máximo 180 días).
- Se invita a todos por igual, sin filtrar por reembolsos, tickets ni satisfacción y sin incentivos. No cambiar esto: Trustpilot prohíbe las invitaciones selectivas.
- Baja desde el correo; no afecta a los correos de compra.

## Activación

1. Crear y verificar el perfil de empresa en Trustpilot y copiar su enlace `https://www.trustpilot.com/evaluate/...`.
2. Aplicar la migración `20261231000200_review_invitations.sql`. No envía nada por sí sola.
3. El enlace de MyTripSim (`https://www.trustpilot.com/evaluate/mytripsim.com`) ya es el predeterminado. `TRUSTPILOT_REVIEW_URL` lo cambia y `REVIEW_EMAILS_ENABLED=false` apaga el envío desde Vercel.
4. En Supabase: `select public.configure_review_invitations(true);`

Para detenerlo: `select public.configure_review_invitations(false);`. Los envíos dudosos quedan en `review_invitations` con estado `review` y no se repiten.

# País de los compradores

`20261231000100_sales_countries.sql` guarda solo el código de país de la conexión al iniciar el pago. Se consulta en `/es/admin/analytics`. Los pedidos anteriores aparecen sin identificar.

# Recordatorio de carrito

`20261231000300_cart_recovery.sql` guarda el correo y los planes solo si el comprador marca la casilla. Envía un aviso una hora después, máximo uno por persona cada 7 días, y nunca si pagó o tiene un pago en curso. Activar: `select public.configure_cart_recovery(true);`. Detener: la misma función con `false`.
