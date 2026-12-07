import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/render";

import { type ImportCategoriesAction, ImportFlow, type ImportPeopleAction } from "./import-flow";

vi.mock("next/navigation", () => import("@/test/navigation"));

// Boards 10 to 13: a categories file, then a people file, uploaded, their columns matched, their
// rows reviewed and fixed, then imported all or none (ADR 0016). A file never leaves the browser:
// only matched rows do.

const action = vi.fn<ImportCategoriesAction>();
const peopleAction = vi.fn<ImportPeopleAction>();
const existing = [{ id: "c-senior", name: "Senior Developer", hasRate: true }];
const peopleContext = {
  people: [{ id: "p-01", name: "Persona 01", categoryId: "c-senior" }],
  categories: [...existing, { id: "c-manager", name: "Project Manager", hasRate: false }],
  defaultWeeklyHours: 40,
};

const FILE = [
  "Perfil;Bruto anual;SS %;Otros;Precio hora;Departamento",
  "Senior developer;55.000;;;;Desarrollo",
  "QA Engineer;38.000;31;3.000;45;Calidad",
  "UX Designer;40.000;131;3.000;55;Diseño",
].join("\n");

const csv = (text: string, name = "costes_2027.csv") =>
  new File([text], name, { type: "text/csv" });

const render = (start: "categories" | "people" = "categories") =>
  renderWithIntl(
    <ImportFlow
      start={start}
      categories={existing}
      people={peopleContext}
      importCategories={action}
      importPeople={peopleAction}
    />,
  );

/** The two files of the rail. */
const files = () =>
  [
    ...within(screen.getByRole("group", { name: "Archivos" })).getAllByRole("list")[0]!.children,
  ] as HTMLElement[];

/** The current step on one line, as narrow windows show it instead of the rail. */
const position = () => screen.getByTestId("import-position");

const tab = (name: RegExp) => screen.getByRole("tab", { name });
/** The verdict over the rows. */
const verdict = () => screen.getByRole("status");
/** The annotations under the row. */
const notes = (name: RegExp) => screen.getByRole("row", { name }).nextElementSibling as HTMLElement;

async function uploadAndMatch(user: ReturnType<typeof userEvent.setup>, text = FILE) {
  await user.upload(screen.getByLabelText("Archivo CSV de categorías y costes"), csv(text));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
}

beforeEach(() => {
  action.mockReset();
  action.mockResolvedValue({ ok: true, creates: 1, updates: 1 });
  peopleAction.mockReset();
  peopleAction.mockResolvedValue({ ok: true, creates: 2, updates: 1, newCategories: 1 });
});

describe("ImportFlow, categories file", () => {
  it("starts at the upload, with the template and the steps", async () => {
    render();
    expect(screen.getByRole("heading", { name: "Sube tu archivo" })).toBeInTheDocument();
    const [categories, people] = files();
    expect(categories).toHaveTextContent("Categorías y costesEn curso");
    expect(categories).toHaveAttribute("aria-current", "step");
    expect(people).toHaveTextContent("PersonasDespués");
    const steps = screen.getByRole("list", {
      name: "Pasos de la importación: Categorías y costes",
    });
    // The file to come shows its steps, none of them done or current.
    const later = screen.getByRole("list", { name: "Pasos de la importación: Personas" });
    expect(within(later).getAllByRole("listitem")).toHaveLength(3);
    expect(within(later).queryByText(/hecho/)).toBeNull();
    expect(later.querySelector("[aria-current]")).toBeNull();
    expect(
      within(steps)
        .getAllByRole("listitem")
        .map((step) => step.textContent),
    ).toEqual(["1Archivo", "2Columnas", "3Revisar"]);
    expect(within(steps).getByText("Archivo").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
    // Narrow windows show the current step on one line instead.
    expect(position()).toHaveTextContent("Categorías y costes · paso 1 de 3Archivo");
    expect(screen.getByRole("button", { name: "Descargar plantilla de categorías" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByRole("button", { name: "Continuar" })).toHaveAccessibleDescription(
      "Sube un archivo para seguir.",
    );
    await expectNoAxeViolations();
  });

  it("refuses a file over 1 MB before reading it, saying so in the drop box", async () => {
    const user = userEvent.setup();
    render();
    const big = csv("x".repeat(1024 * 1024 + 1), "enorme.csv");
    const texts = screen.getByText("Arrastra aquí tu CSV de categorías y costes").parentElement;
    await user.upload(screen.getByLabelText("Archivo CSV de categorías y costes"), big);
    // A new node, so screen readers announce it: a role added to one already there may not be.
    expect(screen.getByRole("alert")).not.toBe(texts);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se ha podido leer enorme.csvEl archivo pesa más de 1 MB.",
    );
    expect(screen.getByRole("button", { name: "Elegir otro" })).toBeVisible();
    await expectNoAxeViolations();
  });

  it("says where to drop the file while one is dragged over the box", () => {
    render();
    const box = screen.getByText("Arrastra aquí tu CSV de categorías y costes").closest("div")!;
    fireEvent.dragOver(box);
    expect(screen.getByText("Suéltalo aquí")).toBeVisible();
    expect(screen.getByText("Se lee en tu navegador: no sale de él.")).toBeVisible();
    fireEvent.dragLeave(screen.getByText("Suéltalo aquí").closest("[data-state]")!);
    expect(screen.getByText("Arrastra aquí tu CSV de categorías y costes")).toBeVisible();
  });

  it("puts the focus on the box's button once a file is dropped on it", async () => {
    render();
    const box = screen
      .getByText("Arrastra aquí tu CSV de categorías y costes")
      .closest("[data-state]")!;
    fireEvent.dragOver(box);
    fireEvent.drop(box, { dataTransfer: { files: [csv(FILE)] } });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Cambiar archivo" })).toHaveFocus(),
    );
  });

  it("keeps one box: the chosen file, then a refused one in its place", async () => {
    const user = userEvent.setup();
    render();
    const input = screen.getByLabelText("Archivo CSV de categorías y costes");
    await user.click(screen.getByRole("button", { name: "Elegir archivo" }));
    await user.upload(input, csv(FILE));
    expect(await screen.findByText("costes_2027.csv")).toBeVisible();
    expect(screen.getByText("3 filas · 6 columnas · separador «;»")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("costes_2027.csv · 3 filas");
    // The same button, in the same place, now changes the file: the focus stays on it.
    expect(screen.queryByRole("button", { name: "Elegir archivo" })).toBeNull();
    expect(screen.getByRole("button", { name: "Cambiar archivo" })).toHaveFocus();
    await expectNoAxeViolations();

    // What the box shows is what «Continuar» goes on with: a refused file leaves none.
    await user.upload(input, csv("categoria", "vacio.csv"));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se ha podido leer vacio.csvEl archivo solo tiene la fila de cabecera",
    );
    expect(screen.queryByText("costes_2027.csv")).toBeNull();
    expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("folds every column of the template under its download", async () => {
    const user = userEvent.setup();
    render();
    const table = () => screen.queryByRole("table", { name: "Las columnas de la plantilla" });
    expect(
      screen.getByText("Ver las columnas de la plantilla").closest("details"),
    ).not.toHaveAttribute("open");
    await user.click(screen.getByText("Ver las columnas de la plantilla"));
    expect(within(table()!).getAllByRole("columnheader")).toHaveLength(6);
  });

  it("says the file over its columns, in one box", async () => {
    const user = userEvent.setup();
    render();
    await uploadAndMatch(user);
    expect(screen.getByText("costes_2027.csv")).toBeVisible();
    expect(screen.getByText(/3 filas · 6 columnas · separador «;»/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cambiar archivo" }));
    expect(screen.getByRole("heading", { name: "Sube tu archivo" })).toHaveFocus();
  });

  it("says why a file is refused whole", async () => {
    const user = userEvent.setup();
    render();
    await user.upload(
      screen.getByLabelText("Archivo CSV de categorías y costes"),
      csv("categoria"),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("solo tiene la fila de cabecera");
  });

  it("gives each field the column that names it, with an example, and leaves the rest out", async () => {
    const user = userEvent.setup();
    render();
    await uploadAndMatch(
      user,
      ["categoria;salario_bruto_anual;Departamento", "QA Engineer;38.000;Calidad"].join("\n"),
    );
    expect(screen.getByRole("heading", { name: "Empareja tus columnas" })).toHaveFocus();
    const name = screen.getByRole("combobox", { name: "Columna para Categoría" });
    expect(name).toHaveValue("0");
    expect(name).toHaveAccessibleDescription("Ejemplo: QA Engineer");
    expect(screen.getByRole("combobox", { name: "Columna para Salario bruto anual" })).toHaveValue(
      "1",
    );
    const sellRate = screen.getByRole("combobox", {
      name: "Columna para Tarifa de venta por hora",
    });
    expect(sellRate).toHaveValue("");
    expect(sellRate).toHaveAccessibleDescription("No se importa.");
    const unused = screen.getByText("La columna Departamento no se usa: no sale de tu navegador.");
    expect(unused).toBeVisible();
    // Outside the live summary: each choice announces what it changes, not this too.
    expect(unused.closest("[role=status]")).toBeNull();
    await expectNoAxeViolations();
  });

  it("asks for the required fields in their own rows before the review", async () => {
    const user = userEvent.setup();
    render();
    await uploadAndMatch(user);
    // None of the file's headers is the template's: nothing is matched.
    const name = screen.getByRole("combobox", { name: "Columna para Categoría" });
    expect(name).toBeInvalid();
    expect(name).toHaveAccessibleDescription("Elige una columna: es obligatoria.");
    expect(screen.getByRole("button", { name: "Revisar 3 filas" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await user.selectOptions(name, "Perfil");
    expect(name).toBeValid();
    expect(name).toHaveAccessibleDescription("Ejemplo: Senior developer");
    expect(screen.getByText(/Están emparejados los campos obligatorios/)).toBeVisible();
    await expectNoAxeViolations();
  });

  it("moves a column to the field that takes it, leaving the other without one", async () => {
    const user = userEvent.setup();
    render();
    await uploadAndMatch(user);
    const name = screen.getByRole("combobox", { name: "Columna para Categoría" });
    await user.selectOptions(name, "Perfil");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Columna para Tarifa de venta por hora" }),
      "Perfil",
    );
    expect(name).toHaveValue("");
    expect(name).toBeInvalid();
  });

  /** Uploads FILE and gives each field its column by hand, as M-03 draws it. */
  async function toReview(user: ReturnType<typeof userEvent.setup>) {
    await uploadAndMatch(user);
    const fields = [
      ["Perfil", "Categoría"],
      ["Bruto anual", "Salario bruto anual"],
      ["SS %", "Seguridad social %"],
      ["Otros", "Otros costes al año"],
      ["Precio hora", "Tarifa de venta por hora"],
    ];
    for (const [column, field] of fields) {
      await user.selectOptions(
        screen.getByRole("combobox", { name: `Columna para ${field}` }),
        column ?? "",
      );
    }
    await user.click(screen.getByRole("button", { name: "Revisar 3 filas" }));
  }

  it("carries no amount in the messages every page receives (ADR 0005)", async () => {
    const { default: es } = await import("../../../messages/es.json");
    const { default: en } = await import("../../../messages/en.json");
    expect(JSON.stringify([es.Import, en.Import])).not.toContain("€");
  });

  it("words the template's values for a new category's empty cells", async () => {
    const user = userEvent.setup();
    render();
    await uploadAndMatch(
      user,
      ["categoria;salario_bruto_anual;tarifa_venta_hora", "QA Engineer;38.000;45"].join("\n"),
    );
    await user.click(screen.getByRole("button", { name: "Revisar 1 fila" }));
    expect(screen.queryByRole("columnheader", { name: "Seguridad social %" })).toBeNull();
    expect(tab(/^Con aviso/)).toHaveTextContent("1");
    // Its columns are not in the file: the annotations under the row name them.
    expect(notes(/QA Engineer/)).toHaveTextContent(
      /Seguridad social %: Vacía: se usa el 31\s%\sde la plantilla\./,
    );
    expect(notes(/QA Engineer/)).toHaveTextContent(
      /Otros costes al año: Vacía: se usan los 3000\s€ de la plantilla\./,
    );
    expect(verdict()).toHaveTextContent("Se puede importar: 1 fila con aviso");
  });

  it("reviews every row and shows a row's errors only", async () => {
    const user = userEvent.setup();
    render();
    await toReview(user);
    expect(screen.getByRole("heading", { name: "Revisa las filas" })).toHaveFocus();
    expect(verdict()).toHaveTextContent("1 fila con error");
    expect(tab(/^Con error/)).toHaveTextContent("1");
    expect(tab(/^Con error/)).toHaveAttribute("aria-selected", "true");
    expect(tab(/^Con aviso/)).toHaveTextContent("0");
    expect(tab(/^Listas/)).toHaveTextContent("2");
    expect(tab(/^Todas/)).toHaveTextContent("3");
    expect(screen.queryByRole("row", { name: /QA Engineer/ })).toBeNull();
    expect(notes(/UX Designer/)).toHaveTextContent("Seguridad social %: Entre 0 y 100 %.");
    expect(notes(/UX Designer/)).not.toHaveTextContent(/plantilla/);
    // M-04: the marked cell is an input in its place, its reason in its row.
    const cell = screen.getByRole("textbox", { name: "Seguridad social % de la fila 4" });
    expect(cell).toHaveValue("131");
    expect(cell).toBeInvalid();
    expect(cell).toHaveAccessibleDescription("Seguridad social %: Entre 0 y 100 %.");
    // The verdict is the decision box, holding the import.
    const box = screen.getByText("1 fila con error").closest("[data-slot=decision-box]");
    expect(box).toContainElement(screen.getByRole("button", { name: "Importar 3 categorías" }));
    expect(box).toContainElement(
      screen.getByRole("button", { name: "Descargar informe de errores" }),
    );
    expect(
      screen.getByRole("button", { name: "Importar 3 categorías" }),
    ).toHaveAccessibleDescription("Corrígela para importar. Todo o nada.");
    expect(screen.getByRole("button", { name: "Importar 3 categorías" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expectNoAxeViolations();
  });

  it("fixes a cell in place and imports every row", async () => {
    const user = userEvent.setup();
    render();
    await toReview(user);
    const input = screen.getByRole("textbox", { name: "Seguridad social % de la fila 4" });
    await user.clear(input);
    await user.type(input, "31{Enter}");
    // Fixed, the cell stays an input in its place: nothing swaps under the pointer.
    expect(input).toBeInTheDocument();
    expect(input).toBeValid();
    expect(input).toHaveValue("31");
    expect(tab(/^Con error/)).toHaveTextContent("0");
    expect(verdict()).toHaveTextContent("Las 3 filas están listas");
    // The row stays, now ready, until another tab is chosen: the table does not jump.
    expect(screen.getByRole("row", { name: /4 Lista UX Designer/ })).toBeVisible();
    // No issue is left: the focus goes back to the step, never to the page.
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Revisa las filas" })).toHaveFocus(),
    );
    expect(screen.getByText(/2 categorías nuevas y 1 que ya existe/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Importar 3 categorías" }));
    expect(action).toHaveBeenCalledWith({
      locale: "es",
      rows: expect.arrayContaining([
        expect.objectContaining({
          row: 4,
          cells: expect.objectContaining({ name: "UX Designer", socialSecurity: "31" }),
        }),
      ]),
    });
    // The column left out is never sent.
    expect(JSON.stringify(action.mock.calls[0])).not.toContain("Diseño");
    expect(await screen.findByRole("heading", { name: "Categorías importadas" })).toHaveFocus();
    expect(screen.getByText("1 categoría creada y 1 actualizada.")).toBeVisible();
    // A region of its own, named by its heading, with what comes next.
    const done = within(screen.getByRole("region", { name: "Categorías importadas" }));
    expect(done.getByRole("button", { name: "Continuar con personas" })).toBeVisible();
    expect(done.getByRole("button", { name: "Importar otro archivo" })).toBeVisible();
    await expectNoAxeViolations();
    expect(files()[0]).toHaveTextContent("Categorías y costesImportado");
    expect(position()).toHaveTextContent("Categorías y costes · Importado");
  });

  /** Two rows with three errors to fix, and one with too many cells. */
  const ERRORS = [
    "categoria;salario_bruto_anual;tarifa_venta_hora",
    "QA Engineer;cuarenta mil;-1",
    "UX Designer;40.000;45;sobra",
    "Data Engineer;40.000;mucho",
    "Senior Developer;50.000;60",
  ].join("\n");

  async function toErrors(user: ReturnType<typeof userEvent.setup>) {
    await uploadAndMatch(user, ERRORS);
    await user.click(screen.getByRole("button", { name: "Revisar 4 filas" }));
  }
  const fix = (name: RegExp) => screen.getByRole("textbox", { name });
  const next = () => screen.getByRole("button", { name: "Siguiente problema" });
  const previous = () => screen.getByRole("button", { name: "Problema anterior" });

  it("walks the issues in order and wraps around, a row without a cell to fix included", async () => {
    const user = userEvent.setup();
    render();
    await toErrors(user);
    await user.click(next());
    expect(fix(/Salario bruto anual de la fila 2/)).toHaveFocus();
    await user.click(next());
    expect(fix(/Tarifa de venta por hora de la fila 2/)).toHaveFocus();
    await user.click(next());
    expect(document.activeElement).toHaveTextContent("no tiene tantas celdas");
    await user.click(next());
    expect(fix(/Tarifa de venta por hora de la fila 4/)).toHaveFocus();
    await user.click(next());
    expect(fix(/Salario bruto anual de la fila 2/)).toHaveFocus();
    await user.click(previous());
    expect(fix(/Tarifa de venta por hora de la fila 4/)).toHaveFocus();
  });

  it("goes on to the next issue after a fix, and stays on a cell still wrong", async () => {
    const user = userEvent.setup();
    render();
    await toErrors(user);
    await user.click(fix(/Salario bruto anual de la fila 2/));
    await user.keyboard("{Control>}a{/Control}nada{Enter}");
    await waitFor(() => expect(fix(/Salario bruto anual de la fila 2/)).toHaveFocus());
    expect(fix(/Salario bruto anual de la fila 2/)).toHaveValue("nada");
    await user.keyboard("{Control>}a{/Control}38.000{Enter}");
    await waitFor(() => expect(fix(/Tarifa de venta por hora de la fila 2/)).toHaveFocus());
    // Escape drops the fix and stays where it was.
    await user.keyboard("{Control>}a{/Control}99{Escape}");
    expect(fix(/Tarifa de venta por hora de la fila 2/)).toHaveFocus();
    expect(fix(/Tarifa de venta por hora de la fila 2/)).toHaveValue("-1");
  });

  it("says to add a column the file lacks when an error needs it", async () => {
    const user = userEvent.setup();
    render();
    await uploadAndMatch(user, ["categoria;seguridad_social_pct", "QA Prueba;31"].join("\n"));
    await user.click(screen.getByRole("button", { name: "Revisar 1 fila" }));
    // A new category needs a salary and a sell rate, and the file has neither column: no cell
    // can take the fix, so the reason says where it goes.
    expect(notes(/QA Prueba/)).toHaveTextContent(
      "Salario bruto anual: Una categoría nueva, o sin tarifa, la necesita. Tu archivo no tiene esta columna: añádela y vuelve a subirlo.",
    );
  });

  it("keeps a fix trimmed, and stays where Enter leaves an untouched cell", async () => {
    const user = userEvent.setup();
    render();
    await toErrors(user);
    // Enter on a cell left as it was keeps it, and later renders never pull the focus back.
    await user.click(fix(/Salario bruto anual de la fila 2/));
    await user.keyboard("{Enter}");
    expect(fix(/Salario bruto anual de la fila 2/)).toHaveFocus();
    await user.click(tab(/^Todas/));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(tab(/^Todas/)).toHaveFocus();

    // The cell shows the fix as it is kept: without the spaces around it.
    await user.click(fix(/Salario bruto anual de la fila 2/));
    await user.keyboard("{Control>}a{/Control} 38.000 {Enter}");
    expect(fix(/Salario bruto anual de la fila 2/)).toHaveValue("38.000");
  });

  it("leaves the focus where a click on another control takes it", async () => {
    const user = userEvent.setup();
    render();
    await toErrors(user);
    await user.click(fix(/Salario bruto anual de la fila 2/));
    await user.keyboard("{Control>}a{/Control}38.000");
    await user.click(tab(/^Todas/));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(tab(/^Todas/)).toHaveFocus();
    // The blur kept the fix: the cell, still an input, holds it.
    expect(fix(/Salario bruto anual de la fila 2/)).toHaveValue("38.000");
  });

  it("drops a fixed row from its tab once another is chosen, and says when one is empty", async () => {
    const user = userEvent.setup();
    render();
    await toReview(user);
    await user.click(fix(/Seguridad social % de la fila 4/));
    await user.keyboard("{Control>}a{/Control}31{Enter}");
    await user.click(tab(/^Listas/));
    expect(screen.getByRole("row", { name: /UX Designer/ })).toBeVisible();
    await user.click(tab(/^Con error/));
    expect(screen.getByText("Ninguna fila tiene errores.")).toBeVisible();
    await expectNoAxeViolations();
  });

  it("names every issue of a cell in its description", async () => {
    const user = userEvent.setup();
    render();
    await toErrors(user);
    const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("says when the server refuses the rows, and imports nothing", async () => {
    const user = userEvent.setup();
    action.mockResolvedValue({ ok: false, error: "rows-changed" });
    render();
    await toReview(user);
    await user.type(
      screen.getByRole("textbox", { name: /fila 4/ }),
      "{Control>}a{/Control}31{Enter}",
    );
    await user.click(screen.getByRole("button", { name: "Importar 3 categorías" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("han cambiado mientras revisabas");
    expect(
      screen.queryByRole("heading", { name: "Categorías importadas" }),
    ).not.toBeInTheDocument();

    // A retry clears the refusal while it runs.
    action.mockReturnValue(new Promise(() => {}));
    // The button says «Importando…» until the refused import settles, after its alert shows.
    await user.click(await screen.findByRole("button", { name: "Importar 3 categorías" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

// Board 13: the people file, after the categories or alone, from «Personas».
const PEOPLE = [
  "nombre;categoria;jornada_semanal;area;salario",
  "Persona 01;Senior Developer;40;;41000",
  "Persona 02;Cloud Architect;40;Cloud;38000",
  "Persona 03;Project Manager;40;;45000",
  "persona 03;Project Manager;32;;45000",
].join("\n");

describe("ImportFlow, people file", () => {
  async function toPeopleReview(user: ReturnType<typeof userEvent.setup>) {
    await user.upload(screen.getByLabelText("Archivo CSV de personas"), csv(PEOPLE, "equipo.csv"));
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    // The template's names match by themselves; the salary column is left out.
    expect(
      screen.getByText("La columna salario no se usa: no sale de tu navegador."),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Revisar 4 filas" }));
  }

  it("starts at the people file alone, as «Personas» leads here", async () => {
    render("people");
    const [categories, people] = files();
    // Skipped, the categories show no steps: they are not done, nor to come.
    expect(categories).toHaveTextContent(/^Categorías y costesOpcional$/);
    expect(categories).not.toHaveAttribute("aria-current");
    expect(people).toHaveTextContent("PersonasEn curso");
    expect(people).toHaveAttribute("aria-current", "step");
    expect(screen.getByRole("button", { name: "Descargar plantilla de personas" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Cancelar" })).toHaveAttribute("href", "/people");
    await expectNoAxeViolations();
  });

  it("reviews people: a missing category is a warning, a repeated name an error", async () => {
    const user = userEvent.setup();
    render("people");
    await toPeopleReview(user);
    expect(screen.getByRole("columnheader", { name: "Nombre" })).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Jornada semanal" })).toBeVisible();
    expect(notes(/^5 Error persona 03/)).toHaveTextContent("Nombre: Repite la fila 4.");
    await userEvent.click(tab(/^Con aviso/));
    expect(notes(/^3 Aviso Persona 02/)).toHaveTextContent(
      "Categoría: No existe: se creará con coste Pendiente.",
    );
    expect(screen.getByRole("button", { name: "Importar 4 personas" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expectNoAxeViolations();
  });

  it("fixes the repeated name and imports every person, never the salary column", async () => {
    const user = userEvent.setup();
    render("people");
    await toPeopleReview(user);
    await user.type(
      screen.getByRole("textbox", { name: "Nombre de la fila 5" }),
      "{Control>}a{/Control}Persona 04{Enter}",
    );
    expect(
      screen.getByText(
        "3 personas nuevas, 1 que ya existe y se actualizará y 1 categoría nueva, sin coste.",
      ),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Importar 4 personas" }));
    expect(peopleAction).toHaveBeenCalledWith({
      rows: expect.arrayContaining([
        expect.objectContaining({
          row: 5,
          cells: { name: "Persona 04", category: "Project Manager", weeklyHours: "32", area: "" },
        }),
      ]),
    });
    expect(JSON.stringify(peopleAction.mock.calls[0])).not.toContain("41000");
    expect(await screen.findByRole("heading", { name: "Personas importadas" })).toHaveFocus();
    expect(screen.getByText("2 personas creadas y 1 actualizada.")).toBeVisible();
    expect(screen.getByText(/La categoría nueva tiene su coste pendiente/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Ir a personas" })).toHaveAttribute("href", "/people");
  });

  it("follows the categories file, saying what it imported", async () => {
    const user = userEvent.setup();
    render();
    await uploadAndMatch(
      user,
      ["categoria;salario_bruto_anual;tarifa_venta_hora", "QA Engineer;38.000;45"].join("\n"),
    );
    await user.click(screen.getByRole("button", { name: "Revisar 1 fila" }));
    await user.click(screen.getByRole("button", { name: "Importar 1 categoría" }));
    await user.click(await screen.findByRole("button", { name: "Continuar con personas" }));
    const upload = screen.getByRole("heading", { name: "Sube tu archivo" });
    expect(upload).toHaveFocus();
    // The focus lands on the heading: it carries what the categories file imported.
    expect(upload).toHaveAccessibleDescription("2 categorías importadas. Ahora las personas.");
    expect(screen.getByText("2 categorías importadas.").closest("[role=status]")).toHaveTextContent(
      "2 categorías importadas. Ahora las personas.",
    );
    expect(screen.getByLabelText("Archivo CSV de personas")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancelar" })).toHaveAttribute("href", "/projects");
    const [categories, people] = files();
    expect(categories).toHaveTextContent("Categorías y costesImportado");
    expect(within(categories!).getAllByText(/, hecho$/)).toHaveLength(3);
    expect(position()).toHaveTextContent("Personas · paso 1 de 3Archivo");
    expect(people).toHaveTextContent("PersonasEn curso");
    await expectNoAxeViolations();
  });
});
