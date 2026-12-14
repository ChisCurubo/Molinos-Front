import { test, expect, type Page } from '@playwright/test'

// Usuario y clave no van en el repo: salen de .env.
//   LOGIN_USER / LOGIN_PASS  -> cuenta principal (administrador)
//   LOGIN_USER2              -> opcional: cuenta NO administradora (misma clave) para probar roles
const USER = process.env.LOGIN_USER ?? ''
const PASS = process.env.LOGIN_PASS ?? ''
const USER2 = process.env.LOGIN_USER2 ?? ''

async function entrar(page: Page, usuario: string) {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Acceder con correo y contraseña' }).click()
  await page.getByLabel('Usuario').fill(usuario)
  await page.getByLabel('Contraseña').fill(PASS)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page).toHaveURL('/')
}

test.describe('Security Standards', () => {
  test.skip(!USER || !PASS, 'Define LOGIN_USER y LOGIN_PASS en .env para correr estos tests')

  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.evaluate(() => localStorage.clear())
  })

  test('should redirect unauthenticated users to login (Auth Guard)', async ({ page }) => {
    for (const route of ['/', '/materiales', '/materiales/viajes', '/usuarios', '/informes']) {
      await page.goto(route)
      await expect(page).toHaveURL(/\/login/)
    }
  })

  test('should restrict module access based on role', async ({ page }) => {
    test.skip(!USER2, 'Define LOGIN_USER2 (cuenta no administradora) en .env')
    await entrar(page, USER2)
    await page.goto('/usuarios') // solo administrador
    await expect(page).toHaveURL('/sin-acceso')
    await expect(page.locator('h1')).toContainText('Acceso restringido')
  })

  test('session data in the browser holds no password and no token', async ({ page }) => {
    await entrar(page, USER)
    const raw = await page.evaluate(() => localStorage.getItem('molinos_erp_session_v1'))
    expect(raw).not.toBeNull()
    const session = JSON.parse(raw!)
    expect(session).toHaveProperty('user')
    expect(session.user).not.toHaveProperty('password')
    expect(session).not.toHaveProperty('token') // el token vive en una cookie httpOnly
    // JavaScript de la página no puede leer la cookie de sesión
    expect(await page.evaluate(() => document.cookie)).not.toContain('token')
    const cookie = (await page.context().cookies()).find((c) => c.name === 'token')
    expect(cookie?.httpOnly).toBe(true)
  })

  test('should enforce logout when the session cookie is gone', async ({ page }) => {
    await entrar(page, USER)
    await page.context().clearCookies() // equivale a cookie vencida o borrada
    await page.reload()
    await expect(page).toHaveURL(/\/login/)
  })

  test('should clear session on logout and block subsequent access', async ({ page }) => {
    await entrar(page, USER)
    await page.getByLabel('Cerrar sesión').click()
    await expect(page).toHaveURL(/\/login/)
    expect(await page.evaluate(() => localStorage.getItem('molinos_erp_session_v1'))).toBeNull()
    await page.goto('/')
    await expect(page).toHaveURL(/\/login/)
  })
})
