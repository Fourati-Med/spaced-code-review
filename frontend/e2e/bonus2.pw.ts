import { expect, test } from "@playwright/test";

test("Bonus 2 – une couverture conforme fait passer la fiche au niveau 2", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const moduleName = "bonus2.ts";
  const card = page.getByRole("button", { name: /bonus2\.ts/ });

  await page.goto("/");
  await button("Nouvelle fiche").click();
  await page.getByLabel("Module", { exact: true }).fill(moduleName);
  await page.getByRole("combobox").selectOption("TEST_COVERAGE");
  await page.getByLabel(/Seuil minimum/).fill("80");
  await button("Créer la fiche").click();
  await expect(card).toContainText("Niveau 1");

  await button("Démarrer la session").click();
  await button(moduleName).click();
  await page.getByLabel("Valeur mesurée").fill("85");
  await button("Évaluer la mesure").click();
  await expect(page.getByText("Conforme", { exact: true })).toBeVisible();
  await button("Confirmer la revue").click();
  await expect(page.getByText("Niveau 2")).toBeVisible();

  // Le rechargement relit les fiches via GET /cards.
  await page.reload();
  await expect(card).toContainText("Niveau 2");
});
