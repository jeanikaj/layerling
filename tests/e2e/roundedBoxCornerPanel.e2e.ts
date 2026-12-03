// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { sceneShape } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollTo ??= () => {};
Element.prototype.scrollIntoView ??= () => {};

function enterRadius(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

it("edits rounded-box corners independently and links them to the smallest current radius", () => {
  const panel = document.createElement("div");
  document.body.appendChild(panel);
  const root = createRoot(panel);
  let shape = sceneShape({ name: "Rounded Box", kind: "roundedBox", color: "#e74c3c", cornerFillet: 10 });
  const render = () => root.render(createElement(ShapeInspector, {
    shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE,
    onSnapChange: () => {}, onSnapOpenChange: () => {},
    onUpdate: (patch: Partial<WorkplaneShape>) => {
      shape = { ...shape, ...patch };
      render();
    },
  }));

  try {
    act(render);
    const cornerInputs = () => [...panel.querySelectorAll<HTMLInputElement>(".property-layout-corners input")];
    const values = () => cornerInputs().map((input) => Number(input.value));
    const linked = [...panel.querySelectorAll<HTMLLabelElement>(".check-property")]
      .find((label) => label.textContent === "Same fillet for all")!.querySelector<HTMLInputElement>("input")!;

    expect(linked.checked).toBe(true);
    expect(values()).toEqual([10, 10, 10, 10]);
    act(() => linked.click());
    enterRadius(cornerInputs()[2], "1+2");
    enterRadius(cornerInputs()[3], "4");
    expect(values()).toEqual([10, 10, 3, 4]);
    expect(shape.cornerFillets).toEqual([10, 10, 4, 3]);
    expect(shape.formulas?.["cornerFillet-frontLeft"]).toBe("1+2");

    act(() => linked.click());
    expect(values()).toEqual([3, 3, 3, 3]);
    expect(shape.cornerFillets).toBeUndefined();
    enterRadius(cornerInputs()[1], "2*3");
    expect(values()).toEqual([6, 6, 6, 6]);
    expect(shape.cornerFillet).toBe(6);
    expect(shape.formulas?.cornerFillet).toBe("2*3");
    expect(cornerInputs().map((input) => input.getAttribute("data-formula"))).toEqual(["", "", "", ""]);
  } finally {
    act(() => root.unmount());
    panel.remove();
  }
});
