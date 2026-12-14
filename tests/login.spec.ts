import { test, expect } from '@playwright/test'

// Usuario y clave no van en el repo: salen de .env (LOGIN_USER / LOGIN_PASS).
const USER = process.env.LOGIN_USER ?? ''
const PASS = process.env.LOGIN_PASS ?? ''

test.describe('Login Flow & Usability', () => {
  test.skip(!USER || !PASS, 'Define LOGIN_USER y LOGIN_PASS en .env para correr estos tests')

  test.beforeEach(async ({ page }) => {
    await page.goto('/login')
    await page.evaluate(() => localStorage.clear())
    await page.goto('/login')
  })

  // Las tarjetas ya no entran solas: eligen el usuario y piden la contraseña.
  test('quick access card pre-fills the user and asks for the password', async ({ page }) => {
    await page.getByRole('button', { name: 'ADMIN David — Panel completo' }).click()
    await expect(page.getByLabel('Usuario')).toHaveValue('david@molinosdecolombia.com')
    await expect(page.getByLabel('Contraseña')).toHaveValue('')
    await expect(page).toHaveURL(/\/login/)
  })

  test('another card pre-fills its own user', async ({ page }) => {
    await page.getByRole('button', { name: 'VICTORIA Módulo de agua' }).click()
    await expect(page.getByLabel('Usuario')).toHaveValue('vicky@molinosdecolombia.com')
  })

  test('should login via credentials form', async ({ page }) => {
    await page.getByRole('button', { name: 'Acceder con correo y contraseña' }).click()
    await page.getByLabel('Usuario').fill(USER)
    await page.getByLabel('Contraseña').fill(PASS)
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await expect(page).toHaveURL('/')
  })

  test('should show a generic error with invalid credentials', async ({ page }) => {
    await page.getByRole('button', { name: 'Acceder con correo y contraseña' }).click()
    await page.getByLabel('Usuario').fill('correo@incorrecto.com')
    await page.getByLabel('Contraseña').fill('claveerronea')
    await page.getByRole('button', { name: 'Ingresar' }).click()
    const errorAlert = page.locator('[role="alert"]')
    await expect(errorAlert).toBeVisible()
    // Mismo texto exista o no el usuario (no revela cuentas)
    await expect(errorAlert).toContainText('Credenciales inválidas')
  })

  test('usability: should support keyboard navigation and form submission', async ({ page }) => {
    await page.getByRole('button', { name: 'Acceder con correo y contraseña' }).click()
    await expect(page.getByLabel('Usuario')).toBeFocused()
    await page.keyboard.type(USER)
    await page.keyboard.press('Tab')
    await expect(page.getByLabel('Contraseña')).toBeFocused()
    await page.keyboard.type(PASS)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL('/')
  })
})
