"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button.tsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";

export function ThemeModeToggle() {
  const { setTheme } = useTheme();

  return (
    <div className="ml-auto flex h-12 shrink-0 items-center">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button aria-label="다크 모드 전환" size="icon" variant="outline">
            <Sun className="size-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute size-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setTheme("light")}>밝은 테마</DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme("dark")}>어두운 테마</DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme("system")}>시스템 설정</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
