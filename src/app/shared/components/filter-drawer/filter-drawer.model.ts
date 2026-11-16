export interface FilterOption {
  readonly id: string;
  readonly label: string;
}

export interface FilterGroup {
  readonly id: string;
  readonly label: string;
  readonly placeholder?: string;
  readonly options: readonly FilterOption[];
  readonly isDropdown?: boolean;
}

export interface FilterState {
  readonly [groupId: string]: readonly string[];
}
