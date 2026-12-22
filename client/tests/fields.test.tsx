import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { TagInput } from "../src/components/Fields";

function Skills({ maxItems = 50, maxLength = 60 }) {
  const [values, setValues] = useState<string[]>([]);
  return (
    <TagInput
      label="Skills"
      values={values}
      onChange={setValues}
      maxItems={maxItems}
      maxLength={maxLength}
    />
  );
}

const added = () =>
  within(screen.getByRole("list"))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

describe("TagInput", () => {
  it("takes a pasted list that is longer than one item may be", async () => {
    const list =
      "JavaScript, React, HTML, CSS, Tailwind CSS, Node.js, Express, MongoDB, REST APIs, Git";
    render(<Skills />);
    await userEvent.click(screen.getByRole("textbox", { name: "Skills" }));
    await userEvent.paste(list);
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(added()).toEqual(list.split(", "));
    expect(screen.getByRole("textbox", { name: "Skills" })).toHaveValue("");
  });

  it("keeps an item that is too long in the box and says why", async () => {
    render(<Skills maxLength={5} />);
    const box = screen.getByRole("textbox", { name: "Skills" });
    await userEvent.click(box);
    await userEvent.paste("Git, JavaScript");
    await userEvent.keyboard("{Enter}");
    expect(added()).toEqual(["Git"]);
    expect(box).toHaveValue("JavaScript");
    expect(screen.getByRole("alert")).toHaveTextContent("at most 5 characters");
    await userEvent.type(box, "{Backspace}");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps what is over the limit in the box", async () => {
    render(<Skills maxItems={2} />);
    const box = screen.getByRole("textbox", { name: "Skills" });
    await userEvent.click(box);
    await userEvent.paste("Git, CSS, HTML");
    await userEvent.keyboard("{Enter}");
    expect(added()).toEqual(["Git", "CSS"]);
    expect(box).toHaveValue("HTML");
  });
});
