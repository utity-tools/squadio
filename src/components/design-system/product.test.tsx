import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderSite } from "@/test/render-site";

import { Category, Compare, Invite, Person, Project } from "./actions";
import { CompareScreen } from "./compare";
import { ChooseDemo, Flow, HistoryDemo } from "./decisions";
import { Delete, Example, Invitation, RoleChange, Stopped } from "./decisions-people";
import { Bar, BenchPiece, Notices, Result, ScenarioPiece, TreeCards } from "./editor";
import { TeamScreen } from "./editor-table";
import { Columns, Fix, Progress, Upload } from "./import";
import { Errors } from "./states";
import { Member } from "./team-member";

// The invitation's sample draws the real page, which reads the router; jsdom has no app router.
vi.mock("@/i18n/navigation", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: vi.fn() }),
}));

// Radix's radio group measures its hidden input; jsdom has no ResizeObserver.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const dialog = () => within(screen.getByRole("dialog"));

describe("the decisions", () => {
  it("save a revision, choose it and undo the choice", async () => {
    const user = userEvent.setup();
    await renderSite(<Flow />);

    await user.click(button("Guardar revisión"));
    await user.click(dialog().getByRole("button", { name: "Guardar la revisión 3" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Revisión 3 guardada."),
    );

    await user.click(screen.getAllByRole("button", { name: "Elegir" })[0]!);
    await user.click(dialog().getByRole("button", { name: "Elegir la revisión 3" }));
    expect(await screen.findByText("Elegido · revisión 3")).toBeVisible();

    await user.click(button("Quitar la elección"));
    await user.click(dialog().getByRole("button", { name: "Quitar la elección" }));
    expect(await screen.findByText("Listo para elegir")).toBeVisible();
  });

  it("tell a refusal inside the dialog", async () => {
    const user = userEvent.setup();
    await renderSite(<ChooseDemo />, "en");
    await user.click(button("With a failure"));

    expect(dialog().getByRole("alert")).toHaveTextContent("It could not be chosen");
  });

  it("show no money, and no choice, without rate access", async () => {
    const user = userEvent.setup();
    await renderSite(<HistoryDemo />);
    expect(screen.getByText(/38\.000/)).toBeVisible();

    await user.click(screen.getByRole("radio", { name: "Sin acceso" }));
    expect(screen.queryByText(/€/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Elegir" })).toBeNull();

    await user.click(screen.getByRole("radio", { name: "Vacío" }));
    expect(screen.getByText("Todavía no hay historial")).toBeVisible();
  });

  it("say what a role loses, and change it", async () => {
    const user = userEvent.setup();
    await renderSite(<RoleChange />);
    await user.click(button("Hacer lector"));
    expect(dialog().getByText("Tarifas, costes y márgenes.")).toBeVisible();
    await user.click(dialog().getByRole("button", { name: "Hacer lector" }));

    expect(await screen.findByRole("button", { name: "Hacer miembro" })).toBeVisible();
  });

  it.each([
    ["es", "Borrar la organización", "Consultora Norte"],
    ["en", "Delete the organization", "North Consulting"],
  ] as const)("delete only once the name is written, in %s", async (locale, verb, name) => {
    const user = userEvent.setup();
    await renderSite(<Delete />, locale);
    await user.click(button(`${verb}…`));
    const confirm = dialog().getByRole("button", { name: verb });
    expect(confirm).toHaveAttribute("aria-disabled", "true");

    await user.type(dialog().getByRole("textbox"), name);
    expect(confirm).toHaveAttribute("aria-disabled", "false");
  });

  it("draw the real example team, each role with a category or left out", async () => {
    const user = userEvent.setup();
    await renderSite(<Example />, "en");
    await user.click(button("Start from an example"));
    const picker = within(screen.getByRole("dialog", { name: "Start from an example team" }));
    expect(picker.getByRole("radio", { name: "Web application 5 open roles" })).toBeChecked();
    expect(picker.getAllByRole("combobox")).toHaveLength(5);
    // The sample's organization has no DevOps Engineer: the role says so, and has none chosen.
    expect(picker.getByText("Your organization has no “DevOps Engineer”.")).toBeVisible();

    await user.selectOptions(
      picker.getByRole("combobox", { name: /^DevOps Engineer ·/ }),
      "Leave out",
    );
    await user.click(picker.getByRole("button", { name: "Create 4 open roles" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(button("Start from an example")).toHaveFocus());
  });

  it("draw the real window of a stopped save, with what is safe and what is lost", async () => {
    const user = userEvent.setup();
    await renderSite(<Stopped />);
    await user.click(button("Ver el aviso"));
    const stopped = within(
      screen.getByRole("alertdialog", { name: "Esta página ya no puede guardar" }),
    );
    expect(stopped.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "A salvoTodo lo guardado hasta las 10:42.",
      "Se pierdeTus 2 últimos cambios, al recargar.",
    ]);

    // Here the reload only closes it, so the sample never leaves the design system.
    await user.click(stopped.getByRole("button", { name: "Recargar la página" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await waitFor(() => expect(button("Ver el aviso")).toHaveFocus());
  });

  it("draw the real invitation page, and tell one that cannot be accepted", async () => {
    const user = userEvent.setup();
    await renderSite(<Invitation />);
    expect(
      screen.getByRole("heading", { level: 3, name: "Te invitan a Consultora Norte" }),
    ).toBeVisible();
    // The last list is the page's; the ones before it are the piece's rules.
    const rows = within(screen.getAllByRole("list").at(-1)!).getAllByRole("listitem");
    expect(rows.map((item) => item.textContent)).toEqual([
      "VerásTarifas, costes y márgenes.",
      "PodrásEditar equipos, proyectos y personas.",
    ]);
    expect(screen.getByText("Has entrado como pau@ejemplo.test.")).toBeVisible();

    await user.click(screen.getByRole("radio", { name: "Caducada" }));
    expect(screen.getByText("Esta invitación caducó")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ir al inicio" })).toBeVisible();

    await user.click(screen.getByRole("radio", { name: "Ya es miembro" }));
    expect(screen.getByText("Ya eres miembro")).toBeVisible();
    expect(screen.getByRole("button", { name: "Abrir Consultora Norte" })).toBeVisible();
  });
});

describe("the actions", () => {
  it("open the app's own project form, which closes once it is saved", async () => {
    const user = userEvent.setup();
    await renderSite(<Project />);
    await user.click(button("Nuevo proyecto"));
    await user.click(dialog().getByRole("button", { name: "Crear proyecto" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("work out the cost per hour as the app does", async () => {
    const user = userEvent.setup();
    await renderSite(<Category />, "en");
    await user.click(button("Edit Senior Developer"));
    // (42,000 × 1.32 + 2,500) ÷ 1,550
    expect(dialog().getByText("€37.38/h")).toBeVisible();

    const salary = dialog().getByRole("textbox", { name: "Gross annual salary" });
    await user.clear(salary);
    await user.type(salary, "50000");
    expect(dialog().getByText("€44.19/h")).toBeVisible();
  });

  it("open the app's own person form, which stays for another one", async () => {
    const user = userEvent.setup();
    await renderSite(<Person />);
    await user.click(button("Añadir persona"));
    await user.click(dialog().getByRole("checkbox", { name: "Añadir otra después" }));
    await user.type(dialog().getByRole("textbox", { name: "Nombre" }), "Marc Oliva");
    await user.click(dialog().getByRole("button", { name: "Guardar persona" }));

    expect(await screen.findByText("Persona «Marc Oliva» guardada")).toBeVisible();
    await waitFor(() => expect(dialog().getByRole("textbox", { name: "Nombre" })).toHaveFocus());
  });

  it("open the app's own add dialog, which warns of an over-allocation and does not prevent it", async () => {
    const user = userEvent.setup();
    await renderSite(<Member />);
    await user.click(button("Añadir al equipo…"));
    await user.click(dialog().getByRole("radio", { name: /^Marc Oliva, .*80\s%/ }));
    expect(dialog().getByRole("status")).toHaveTextContent(
      /Por encima del 100\s% en 2 semanas: .*180\s% con Mobile app/,
    );
    await user.click(dialog().getByRole("radio", { name: /^Inés Prado/ }));
    expect(dialog().getByRole("status")).toBeEmptyDOMElement();

    await user.click(dialog().getByRole("button", { name: "Añadir" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(button("Añadir al equipo…")).toHaveFocus());
  });

  it("open the app's own edit and move dialogs", async () => {
    const user = userEvent.setup();
    await renderSite(<Member />, "en");
    await user.click(button("Edit…"));
    expect(dialog().getByRole("textbox", { name: "Allocation (%)" })).toHaveValue("100");
    await user.click(dialog().getByRole("button", { name: "Cancel" }));

    await user.click(button("Move to…"));
    expect(dialog().getByRole("combobox", { name: "Reports to" })).toBeVisible();
    await user.click(dialog().getByRole("button", { name: "Move" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    ["es", "Comparar", "3 marcados, el máximo.", "Desmarcar"],
    ["en", "Compare", "3 marked, the maximum.", "Unmark"],
  ] as const)(
    "mark up to three scenarios to compare, in %s, and lead nowhere",
    async (locale, compare, most, unmark) => {
      const user = userEvent.setup();
      await renderSite(<Compare />, locale);
      const tick = (plan: string) => screen.getByRole("checkbox", { name: `${compare} ${plan}` });
      for (const plan of ["Plan A", "Plan B", "Plan C"]) await user.click(tick(plan));
      expect(screen.getByRole("status")).toHaveTextContent(most);
      expect(tick("Plan D")).toBeDisabled();

      const sent = vi.fn((event: SubmitEvent) => event.defaultPrevented);
      document.addEventListener("submit", sent);
      await user.click(tick("Plan C"));
      await user.click(button(compare));
      document.removeEventListener("submit", sent);
      expect(sent).toHaveReturnedWith(true);

      await user.click(button(unmark));
      expect(tick("Plan A")).toHaveFocus();
    },
  );

  it("create an invitation and say its link is copied", async () => {
    const user = userEvent.setup();
    await renderSite(<Invite />);
    await user.click(button("Invitar"));
    await user.click(dialog().getByRole("radio", { name: /Lector/ }));
    await user.click(dialog().getByRole("button", { name: "Crear la invitación" }));
    await user.click(dialog().getByRole("button", { name: "Copiar el enlace" }));

    expect(dialog().getByRole("button", { name: "Enlace copiado" })).toBeVisible();
    await user.click(dialog().getByRole("button", { name: "Hecho" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("the other samples", () => {
  it("offer to try again when saving fails", async () => {
    const user = userEvent.setup();
    await renderSite(<Bar />);
    await user.click(screen.getByRole("radio", { name: "Fallo" }));

    expect(button("Reintentar")).toBeVisible();
    expect(screen.getByText("No se ha podido guardar")).toHaveClass("text-status-bad-text");
  });

  it("draw the real bar: the scenario with its chip, its saving, then the actions", async () => {
    await renderSite(<Bar />);
    const bar = screen.getByRole("region", { name: "Datos del escenario" });

    expect(within(bar).getByText("Borrador")).toBeVisible();
    const saved = within(bar).getByText("Guardado");
    const undo = within(bar).getByRole("button", { name: "Deshacer" });
    expect(saved.compareDocumentPosition(undo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // «Añadir al equipo» lives in the bench's row (E-05), not in the bar.
    expect(within(bar).queryByRole("button", { name: /Añadir al equipo/ })).toBeNull();
  });

  it("draw the real result: on target, below target and pending, each a region of its own", async () => {
    await renderSite(<Result />);

    // Named apart: one page holds them all, and a landmark's name must be unique.
    const headline = (name: string) =>
      screen.getByRole("region", { name: `Margen neto · ${name}` });
    const figure = headline("En objetivo").querySelector("[data-part='figure']")!;
    expect(figure.textContent!.replace(/\s/g, " ")).toBe("38.000 € · 31,7 %");
    expect(within(headline("En objetivo")).getByText("En objetivo")).toBeVisible();
    expect(within(headline("Bajo objetivo")).getByText("Bajo objetivo")).toBeVisible();
    expect(within(headline("Incompleto")).getByText("Pendiente")).toBeVisible();
    expect(screen.queryByRole("region", { name: "Margen neto" })).toBeNull();
  });

  it("draw the real scenario card, its revisions counted on «Historial»", async () => {
    await renderSite(<ScenarioPiece />);

    expect(screen.getByRole("group", { name: "Plan A" })).toBeVisible();
    const tabs = screen.getByRole("tablist", { name: "Ficha del escenario" });
    expect(within(tabs).getAllByRole("tab")[1]).toHaveTextContent(/^Historial\s*2$/);
    expect(screen.getByRole("region", { name: "Margen neto" })).toBeVisible();
  });

  it("draw the real team table, folding a branch with the arrows", async () => {
    const user = userEvent.setup();
    await renderSite(<TeamScreen />);

    const grid = screen.getByRole("treegrid", { name: "Tabla del equipo" });
    expect(
      within(grid)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(["Equipo", "Dedicación", "Fechas", "Horas efectivas", "Acciones"]);
    expect(grid).toHaveTextContent("Falta el coste");
    expect(within(grid).getByRole("rowheader")).toHaveTextContent("3 personas y 1 vacante");

    expect(within(grid).getByText("Frontend")).toBeVisible();
    // A click focuses the team cell: Left goes to the row, Left again folds it.
    await user.click(within(grid).getByText("Tech lead"));
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(within(grid).queryByText("Frontend")).toBeNull();
  });

  it("draw the real tree card, a notice in the share's place and the others counted", async () => {
    await renderSite(<TreeCards />);

    expect(document.querySelectorAll("[data-card-row='figures']")).toHaveLength(9);
    // The long text sample has two notices: the first shows, the second is counted.
    expect(screen.getByText("+1")).toBeVisible();
    expect(document.querySelectorAll("[data-missing-rate]")).toHaveLength(2);
  });

  it("draw the real team notices, heaviest first, each with its remedy", async () => {
    await renderSite(<Notices />);

    const rows = within(
      screen.getByRole("region", { name: "Avisos del equipo · ejemplo" }),
    ).getAllByRole("listitem");
    expect(rows.map((row) => row.dataset.tone)).toEqual(["bad", "warn", "warn", "plain"]);
    expect(within(rows[0]!).getByRole("link", { name: "Completar" })).toBeVisible();
    expect(within(rows[1]!).getByRole("button", { name: "Ver" })).toBeVisible();
    expect(within(rows[3]!).getByRole("button", { name: "Quitar la elección" })).toBeVisible();
  });

  it("draw the real bench: today's occupancy in words, the person on the team, never red", async () => {
    await renderSite(<BenchPiece />);

    expect(screen.getByText("Hoy 130 %")).toHaveClass("text-brand-text");
    expect(screen.getByText("En el equipo")).toBeVisible();
    expect(screen.getAllByRole("button", { name: /^Ver semanas de / })).not.toHaveLength(0);
  });

  it("show every line of a comparison when asked", async () => {
    const user = userEvent.setup();
    await renderSite(<CompareScreen />);
    expect(screen.queryByText("Ingresos")).toBeNull();
    await user.click(screen.getByRole("radio", { name: "Todo" }));

    expect(screen.getByText("Ingresos")).toBeVisible();
  });

  it("draw the real drop box in its four states, the refused one as an alert", async () => {
    await renderSite(<Upload />);
    expect(screen.getByText("Arrastra aquí tu CSV de personas")).toBeVisible();
    expect(screen.getByText("Suéltalo aquí")).toBeVisible();
    expect(screen.getByText("personas.csv")).toBeVisible();
    expect(screen.getByText("14 filas · 4 columnas · separador «;»")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /^No se ha podido leer personas\.xlsxEl archivo no está en UTF-8/,
    );
    // The dragged-over box keeps its button, hidden, so nothing moves.
    expect(screen.getAllByRole("button", { name: "Elegir archivo" })).toHaveLength(2);
    expect(button("Cambiar archivo")).toBeVisible();
    expect(button("Elegir otro")).toBeVisible();
  });

  it("draw the real rail of steps, and its line on phones", async () => {
    await renderSite(<Progress />);
    const rail = within(screen.getByRole("group", { name: "Archivos" }));
    const people = rail.getByRole("list", { name: "Pasos de la importación: Personas" });
    expect(within(people).getByText("Columnas").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(rail.getAllByText(/, hecho$/)).toHaveLength(4);
    expect(screen.getByTestId("import-position")).toHaveTextContent(
      "Personas · paso 2 de 3Columnas",
    );
  });

  it("draw the real column step, a required field without a column saying so in its row", async () => {
    const user = userEvent.setup();
    await renderSite(<Columns />);
    expect(screen.getByRole("combobox", { name: "Columna para Nombre" })).toHaveValue("0");
    const category = screen.getByRole("combobox", { name: "Columna para Categoría" });
    expect(category).toBeInvalid();
    expect(category).toHaveAccessibleDescription("Elige una columna: es obligatoria.");

    await user.selectOptions(category, "puesto");
    expect(category).toBeValid();
    expect(category).toHaveAccessibleDescription("Ejemplo: Senior Developer");
  });

  it("draw the real review, a wrong cell fixed where it is", async () => {
    const user = userEvent.setup();
    await renderSite(<Fix />);
    expect(screen.getByRole("status")).toHaveTextContent("1 fila con error");
    const cell = screen.getByRole("textbox", { name: "Jornada semanal de la fila 3" });
    expect(cell).toBeInvalid();
    expect(button("Importar 3 personas")).toHaveAttribute("aria-disabled", "true");

    await user.clear(cell);
    await user.type(cell, "30{Enter}");
    expect(cell).toBeValid();
    expect(screen.getByRole("status")).toHaveTextContent("Las 3 filas están listas");
    expect(button("Importar 3 personas")).toHaveAttribute("aria-disabled", "false");
  });

  it("tell each error apart", async () => {
    const user = userEvent.setup();
    await renderSite(<Errors />);
    await user.click(screen.getByRole("radio", { name: "Fallo" }));
    expect(screen.getByText("No se ha podido abrir esta página")).toBeVisible();

    await user.click(screen.getByRole("radio", { name: "Sin acceso" }));
    expect(screen.getByText("No tienes acceso a los costes")).toBeVisible();
  });
});
