"use client";

import { Check } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type MultiSelectOption = {
  value: string;
  label: string;
};

export function MultiSelect({
  name,
  options,
  defaultValue = [],
  placeholder,
}: {
  name: string;
  options: MultiSelectOption[];
  defaultValue?: string[];
  placeholder: string;
}) {
  const [values, setValues] = useState<string[]>(defaultValue);

  const label = useMemo(() => {
    if (!values.length) {
      return placeholder;
    }

    return options
      .filter((option) => values.includes(option.value))
      .map((option) => option.label)
      .join(", ");
  }, [options, placeholder, values]);

  function toggle(value: string) {
    setValues((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  }

  return (
    <>
      <input type="hidden" name={name} value={values.join(",")} />
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full justify-start text-left font-normal">
            {label}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[320px] p-0" align="start">
          <Command>
            <CommandInput placeholder="Поиск роли..." />
            <CommandList>
              <CommandEmpty>Ничего не найдено</CommandEmpty>
              <CommandGroup>
                {options.map((option) => {
                  const checked = values.includes(option.value);

                  return (
                    <CommandItem key={option.value} onSelect={() => toggle(option.value)}>
                      <Check className={cn("mr-2 size-4", checked ? "opacity-100" : "opacity-0")} />
                      {option.label}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </>
  );
}
