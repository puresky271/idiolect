"use client";

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface CustomSelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  id?: string;
  value: string;
  options: CustomSelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  minWidth?: number;
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: "bottom" | "top";
}

export function CustomSelect({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  minWidth,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const [portalTheme, setPortalTheme] = useState<string>("dark");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const selected = options[selectedIndex] ?? options[0];

  const syncPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const estimatedH = Math.min(256, options.length * 36 + 12);
    const spaceBelow = viewportH - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const placeTop = spaceBelow < Math.min(180, estimatedH) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(256, placeTop ? spaceAbove : spaceBelow));
    const menuWidth = Math.min(Math.max(rect.width, 180), viewportW - 16);
    const left = Math.max(8, Math.min(rect.left, viewportW - menuWidth - 8));
    const top = placeTop ? rect.top - 5 : rect.bottom + 5;

    setMenuPos({
      top,
      left,
      width: menuWidth,
      maxHeight,
      placement: placeTop ? "top" : "bottom",
    });

    const themeHost =
      rootRef.current?.closest("[data-theme]") ?? document.documentElement;
    setPortalTheme(themeHost?.getAttribute("data-theme") || "dark");
  }, [options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    syncPosition();
  }, [open, syncPosition]);

  useEffect(() => {
    if (!open) return;
    setHighlightIdx(selectedIndex);

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightIdx((i) => (i + 1) % options.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightIdx((i) => (i - 1 + options.length) % options.length);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const opt = options[highlightIdx];
        if (opt) {
          onChange(opt.value);
          setOpen(false);
          triggerRef.current?.focus();
        }
      }
    };

    const onViewportChange = (e: Event) => {
      if (e.type === "scroll" && menuRef.current?.contains(e.target as Node)) {
        return;
      }
      syncPosition();
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [open, highlightIdx, options, onChange, selectedIndex, syncPosition]);

  return (
    <div
      ref={rootRef}
      className="id-cselect"
      data-open={open ? "true" : "false"}
      style={minWidth ? { minWidth } : undefined}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className="id-cselect-trigger"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="id-cselect-value">{selected?.label ?? ""}</span>
        <ChevronDown size={14} className="id-cselect-chevron" aria-hidden="true" />
      </button>

      {open &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={listId}
            role="listbox"
            data-theme={portalTheme}
            className="id-cselect-menu id-cselect-portal"
            style={{
              position: "fixed",
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
              transform: menuPos.placement === "top" ? "translateY(-100%)" : undefined,
            }}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightIdx;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className="id-cselect-option"
                  data-selected={isSelected ? "true" : "false"}
                  data-highlighted={isHighlighted ? "true" : "false"}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                >
                  <span className="id-cselect-option-label">{opt.label}</span>
                  {isSelected && (
                    <Check size={13} aria-hidden="true" className="id-cselect-check" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
