export interface DashboardFilterCriteria {
  readonly dateRange: {
    readonly startDate: string;
    readonly endDate: string;
    readonly label: string;
  };
  readonly projectIds: readonly string[];
  readonly employeeIds: readonly string[];
  readonly activityIds: readonly string[];
  readonly projectStatuses: readonly string[];
  readonly assignmentStatuses: readonly string[];
}

export interface DashboardFilterOption {
  readonly id: string;
  readonly label: string;
  readonly checked?: boolean;
}

export interface DashboardFilterSection {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly placeholder?: string;
  readonly isDropdown?: boolean;
  readonly isOpen?: boolean;
  readonly options: readonly DashboardFilterOption[];
}
