import { expect, test } from '@playwright/test'

test('the concepts page renders the vocabulary', async ({ page }) => {
  await page.goto('concepts/')
  await expect(page.getByRole('heading', { level: 1, name: 'Concepts' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'extra', exact: true })).toBeVisible()
})

test('the layout page shows the tested computeLayout example', async ({ page }) => {
  await page.goto('layout/')
  await expect(page.getByRole('heading', { level: 1, name: 'Layout' })).toBeVisible()
  await expect(page.getByText('getKey: (product) => product.sku')).toBeVisible()
})

test('the looping page explains slots and limits', async ({ page }) => {
  await page.goto('looping/')
  await expect(page.getByRole('heading', { level: 1, name: 'Looping' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Limits' })).toBeVisible()
})
