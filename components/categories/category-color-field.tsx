"use client";

import { useState } from "react";
import { ColorPicker } from "@/components/elements/forms";
import { Field } from "@/components/elements/primitives";

export function CategoryColorField({
  name = "color",
  initial,
  label = "Cor (opcional)",
  hint = "Escolha uma cor da paleta ou personalize com HEX.",
}: {
  name?: string;
  initial?: string | null;
  label?: string;
  hint?: string;
}) {
  const [color, setColor] = useState<string>(initial || "");

  return (
    <Field label={label} hint={hint}>
      <input type="hidden" name={name} value={color} />
      <ColorPicker initial={color || undefined} onChange={setColor} />
    </Field>
  );
}
