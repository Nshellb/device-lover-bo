"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

/**
 * 네이티브 <select>를 대체하는 커스텀 SelectBox.
 *
 * WAI-ARIA APG의 "Select-Only Combobox" 패턴을 따른다.
 * - 포커스는 항상 combobox(트리거)에 머물고, 옵션 이동은 aria-activedescendant로 알린다.
 * - 리스트박스는 mousedown 기본 동작을 막아 클릭해도 포커스를 빼앗지 않는다.
 * - 브라우저/OS 기본 select UI를 쓰지 않으므로 어디서나 같은 모양으로 그려진다.
 *
 * https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/
 */

export type SelectOption<T extends string> = {
  value: T;
  label: string;
  disabled?: boolean;
};

type SelectBoxProps<T extends string> = {
  /** 화면에 보이는 라벨. 없으면 aria-label로 이름을 준다. */
  label?: string;
  "aria-label"?: string;
  /** 라벨을 화면에서만 숨긴다(스크린리더는 계속 읽음). */
  hideLabel?: boolean;
  labelClassName?: string;
  options: readonly SelectOption<T>[];
  /** 제어 모드. 생략하면 defaultValue로 시작하는 비제어 모드(서버 컴포넌트의 GET form 등). */
  value?: T | null;
  defaultValue?: T | null;
  onChange?: (value: T) => void;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  invalid?: boolean;
  /** 네이티브 required처럼 값이 비어 있으면 form 제출을 막는다. */
  required?: boolean;
  /** 지정하면 같은 name으로 form 전송에 포함된다. */
  name?: string;
  id?: string;
  /** 바깥 래퍼에 붙는다. 너비(w-36 등)는 여기로 준다. 생략하면 가장 긴 옵션 너비에 맞춘다. */
  className?: string;
  "aria-describedby"?: string;
};

const SIZE_CLASS = {
  sm: "px-2.5 py-1.5 text-xs",
  md: "px-3 py-1.5 text-sm",
  lg: "px-3 py-2 text-sm",
} as const;

const DEFAULT_LABEL_CLASS = "mb-1 block text-xs font-medium text-zinc-500 dark:text-zinc-400";

const PAGE_STEP = 10;
const TYPEAHEAD_RESET_MS = 500;
const LISTBOX_MAX_HEIGHT = 240; // max-h-60
const OPTION_HEIGHT_ESTIMATE = 32;

const CHOSUNG = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";

/** 입력 글자가 라벨 앞부분과 맞는지 본다. 한글은 초성만 쳐도 맞는 것으로 본다(ㅇ → 운영체제). */
function matchesTypeahead(label: string, query: string): boolean {
  const text = label.trim().toLowerCase();
  if (text.length < query.length) return false;
  return [...query].every((char, index) => {
    const target = text[index];
    if (target === char) return true;
    const syllable = target.charCodeAt(0) - 0xac00;
    return syllable >= 0 && syllable < 11172 && CHOSUNG[Math.floor(syllable / 588)] === char;
  });
}

function joinClass(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function SelectBox<T extends string>({
  label,
  "aria-label": ariaLabel,
  hideLabel = false,
  labelClassName = DEFAULT_LABEL_CLASS,
  options,
  value: controlledValue,
  defaultValue = null,
  onChange,
  placeholder = "선택하세요",
  size = "md",
  disabled = false,
  invalid = false,
  required = false,
  name,
  id,
  className,
  "aria-describedby": describedBy,
}: SelectBoxProps<T>) {
  const [uncontrolledValue, setUncontrolledValue] = useState<T | null>(defaultValue);
  const isControlled = controlledValue !== undefined;
  const value = isControlled ? controlledValue : uncontrolledValue;

  const baseId = useId();
  const comboboxId = id ?? `${baseId}-combobox`;
  const labelId = `${baseId}-label`;
  const listboxId = `${baseId}-listbox`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const comboboxRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ buffer: "", timer: 0 });

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [placement, setPlacement] = useState<"bottom" | "top">("bottom");
  // required 검증에 걸렸을 때 빨간 테두리로 표시하고, 값을 고르면 해제한다.
  const [validationFailed, setValidationFailed] = useState(false);
  const showInvalid = invalid || validationFailed;

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  // 키보드로 옮긴 활성 옵션이 스크롤 영역 밖이면 리스트박스 안에서만 스크롤한다(페이지는 움직이지 않음).
  useEffect(() => {
    const listbox = listboxRef.current;
    if (!open || !listbox || activeIndex < 0) return;
    const option = listbox.children[activeIndex] as HTMLElement | undefined;
    if (!option) return;
    if (option.offsetTop < listbox.scrollTop) {
      listbox.scrollTop = option.offsetTop;
    } else if (option.offsetTop + option.offsetHeight > listbox.scrollTop + listbox.clientHeight) {
      listbox.scrollTop = option.offsetTop + option.offsetHeight - listbox.clientHeight;
    }
  }, [open, activeIndex]);

  useEffect(() => {
    const state = typeahead.current;
    return () => window.clearTimeout(state.timer);
  }, []);

  const isEnabled = (index: number) =>
    index >= 0 && index < options.length && !options[index].disabled;

  function findEnabled(start: number, direction: 1 | -1): number {
    for (let index = start; index >= 0 && index < options.length; index += direction) {
      if (isEnabled(index)) return index;
    }
    return -1;
  }

  const firstIndex = () => findEnabled(0, 1);
  const lastIndex = () => findEnabled(options.length - 1, -1);

  /** from에서 delta만큼 이동하되 끝에서 멈추고, 비활성 옵션은 건너뛴다. */
  function move(from: number, delta: number): number {
    const direction = delta > 0 ? 1 : -1;
    const target = Math.min(Math.max(from + delta, 0), options.length - 1);
    const forward = findEnabled(target, direction);
    if (forward !== -1) return forward;
    const backward = findEnabled(target, direction === 1 ? -1 : 1);
    return backward !== -1 ? backward : from;
  }

  function openListbox(index: number) {
    if (disabled) return;
    const rect = comboboxRef.current?.getBoundingClientRect();
    if (rect) {
      const needed = Math.min(LISTBOX_MAX_HEIGHT, options.length * OPTION_HEIGHT_ESTIMATE + 8);
      const below = window.innerHeight - rect.bottom;
      setPlacement(below < needed && rect.top > below ? "top" : "bottom");
    }
    setActiveIndex(index);
    setOpen(true);
  }

  function commit(index: number) {
    if (!isEnabled(index)) return;
    const option = options[index];
    setValidationFailed(false);
    if (option.value !== value) {
      if (!isControlled) setUncontrolledValue(option.value);
      onChange?.(option.value);
    }
    setOpen(false);
  }

  function resetTypeahead() {
    window.clearTimeout(typeahead.current.timer);
    typeahead.current.buffer = "";
  }

  /** 입력된 글자로 옵션을 찾는다. 같은 글자를 반복하면 해당 글자로 시작하는 옵션을 순환한다. */
  function findByTypeahead(char: string): number {
    const state = typeahead.current;
    window.clearTimeout(state.timer);
    state.timer = window.setTimeout(() => {
      state.buffer = "";
    }, TYPEAHEAD_RESET_MS);
    state.buffer += char.toLowerCase();

    const repeated = [...state.buffer].every((c) => c === state.buffer[0]);
    const query = repeated ? state.buffer[0] : state.buffer;
    const current = open ? activeIndex : selectedIndex;
    const start = current < 0 ? 0 : current + (query.length === 1 ? 1 : 0);

    for (let step = 0; step < options.length; step += 1) {
      const index = (start + step) % options.length;
      if (isEnabled(index) && matchesTypeahead(options[index].label, query)) return index;
    }
    return -1;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    const { key, altKey, ctrlKey, metaKey } = event;
    const printable = key.length === 1 && !ctrlKey && !metaKey && !altKey;
    const typing = typeahead.current.buffer !== "";

    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || (key === " " && !typing)) {
        event.preventDefault();
        openListbox(selectedIndex >= 0 ? selectedIndex : firstIndex());
      } else if (key === "Home") {
        event.preventDefault();
        openListbox(firstIndex());
      } else if (key === "End") {
        event.preventDefault();
        openListbox(lastIndex());
      } else if (printable) {
        event.preventDefault();
        const match = findByTypeahead(key);
        openListbox(match !== -1 ? match : selectedIndex >= 0 ? selectedIndex : firstIndex());
      }
      return;
    }

    switch (key) {
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex(activeIndex < 0 ? firstIndex() : move(activeIndex, 1));
        return;
      case "ArrowUp":
        event.preventDefault();
        if (altKey) commit(activeIndex);
        else setActiveIndex(activeIndex < 0 ? lastIndex() : move(activeIndex, -1));
        return;
      case "Home":
        event.preventDefault();
        setActiveIndex(firstIndex());
        return;
      case "End":
        event.preventDefault();
        setActiveIndex(lastIndex());
        return;
      case "PageDown":
        event.preventDefault();
        setActiveIndex(move(Math.max(activeIndex, 0), PAGE_STEP));
        return;
      case "PageUp":
        event.preventDefault();
        setActiveIndex(move(Math.max(activeIndex, 0), -PAGE_STEP));
        return;
      case "Enter":
        event.preventDefault();
        commit(activeIndex);
        return;
      case "Escape":
        event.preventDefault();
        event.stopPropagation(); // 바깥 다이얼로그가 같이 닫히지 않도록
        setOpen(false);
        return;
      case "Tab":
        // APG: Tab은 활성 옵션을 선택하고 포커스는 자연스럽게 다음 요소로 이동한다.
        commit(activeIndex);
        setOpen(false);
        return;
    }

    if (key === " " && !typing) {
      event.preventDefault();
      commit(activeIndex);
    } else if (printable) {
      event.preventDefault();
      const match = findByTypeahead(key);
      if (match !== -1) setActiveIndex(match);
    }
  }

  return (
    <div className={className}>
      {label ? (
        <span
          id={labelId}
          className={hideLabel ? "sr-only" : joinClass(labelClassName, "cursor-pointer")}
          onClick={() => comboboxRef.current?.focus()}
        >
          {label}
        </span>
      ) : null}
      <div className="relative">
        {name !== undefined || required ? (
          // form 전송과 네이티브 required 검증을 위한 숨은 input. 포커스가 오면 combobox로 돌려준다.
          <input
            tabIndex={-1}
            aria-hidden="true"
            name={name}
            required={required}
            disabled={disabled}
            value={value ?? ""}
            onChange={() => {}}
            onInvalid={() => setValidationFailed(true)}
            onFocus={() => comboboxRef.current?.focus()}
            className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
          />
        ) : null}
        <div
          ref={comboboxRef}
          id={comboboxId}
          role="combobox"
          tabIndex={disabled ? -1 : 0}
          aria-labelledby={label ? labelId : undefined}
          aria-label={label ? undefined : ariaLabel}
          aria-controls={listboxId}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          aria-describedby={describedBy}
          aria-disabled={disabled || undefined}
          aria-invalid={showInvalid || undefined}
          aria-required={required || undefined}
          onClick={() => {
            if (open) setOpen(false);
            else openListbox(selectedIndex >= 0 ? selectedIndex : firstIndex());
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            setOpen(false);
            resetTypeahead();
          }}
          className={joinClass(
            "relative flex w-full cursor-pointer select-none items-center justify-between gap-2 rounded-lg border bg-white text-left text-zinc-900 outline-none transition-colors",
            SIZE_CLASS[size],
            "focus-visible:ring-2 focus-visible:ring-blue-500/40 dark:bg-zinc-800 dark:text-zinc-100",
            showInvalid
              ? "border-red-500 dark:border-red-500"
              : open
                ? "border-blue-500 dark:border-blue-400"
                : "border-zinc-300 hover:border-zinc-400 focus-visible:border-blue-500 dark:border-zinc-700 dark:hover:border-zinc-500",
            disabled && "cursor-not-allowed opacity-50",
          )}
        >
          {/*
            네이티브 select처럼 가장 긴 옵션 너비에 맞추기 위해 모든 라벨을 같은 격자 칸에 겹쳐 두고
            선택된 것만 보이게 한다(invisible은 스크린리더에서도 숨겨짐). 너비가 고정되면 말줄임된다.
          */}
          <span className="grid min-w-0">
            {[placeholder, ...options.map((option) => option.label)].map((text, index) => (
              <span key={index} className="invisible col-start-1 row-start-1 truncate">
                {text}
              </span>
            ))}
            <span
              className={joinClass(
                "col-start-1 row-start-1 truncate",
                !selected && "text-zinc-400 dark:text-zinc-500",
              )}
            >
              {selected?.label ?? placeholder}
            </span>
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className={joinClass(
              "size-4 shrink-0 text-zinc-500 transition-transform dark:text-zinc-400",
              open && "rotate-180",
            )}
          >
            <path
              d="M4 6l4 4 4-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          aria-labelledby={label ? labelId : undefined}
          aria-label={label ? undefined : ariaLabel}
          tabIndex={-1}
          hidden={!open}
          onMouseDown={(event) => event.preventDefault()}
          className={joinClass(
            // 트리거보다 좁아지지 않고, 트리거가 좁게 고정된 경우엔 옵션 길이만큼 넓어진다.
            "absolute left-0 z-50 max-h-60 w-max min-w-full max-w-[min(24rem,90vw)] overflow-y-auto overscroll-contain rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-800",
            placement === "top" ? "bottom-full mb-1" : "top-full mt-1",
          )}
        >
          {options.map((option, index) => {
            const isSelected = index === selectedIndex;
            return (
              <div
                key={option.value}
                id={optionId(index)}
                role="option"
                aria-selected={isSelected}
                aria-disabled={option.disabled || undefined}
                onMouseMove={() => {
                  if (isEnabled(index) && index !== activeIndex) setActiveIndex(index);
                }}
                onClick={() => commit(index)}
                className={joinClass(
                  "flex cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-zinc-900 dark:text-zinc-100",
                  size === "sm" ? "text-xs" : "text-sm",
                  index === activeIndex && "bg-zinc-100 dark:bg-zinc-700",
                  isSelected && "font-medium",
                  option.disabled && "cursor-not-allowed opacity-40",
                )}
              >
                <span className="truncate">{option.label}</span>
                {isSelected ? (
                  <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0 text-blue-600 dark:text-blue-400">
                    <path
                      d="M3.5 8.5l3 3 6-7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
