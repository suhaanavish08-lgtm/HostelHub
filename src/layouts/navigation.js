// Sidebar links for each role.
import {
  LayoutDashboard, BedDouble, FileText, Home, Wallet, Wrench, Megaphone, Bell, UserCircle,
  ClipboardCheck, Users, DoorOpen, Building2, UserCog, KeyRound, BarChart3, Mail, HardHat,
} from 'lucide-react'

export const NAV = {
  student: [
    { to: '/student', label: 'Overview', icon: LayoutDashboard, end: true },  // end = exact match only
    { to: '/student/rooms', label: 'Explore Rooms', icon: BedDouble },
    { to: '/student/applications', label: 'My Applications', icon: FileText },
    { to: '/student/my-room', label: 'My Room', icon: Home },
    { to: '/student/fees', label: 'Fees & Payments', icon: Wallet },
    { to: '/student/complaints', label: 'Complaints', icon: Wrench },
    { to: '/student/announcements', label: 'Announcements', icon: Megaphone },
    { to: '/student/notifications', label: 'Notifications', icon: Bell },
    { to: '/student/profile', label: 'Profile', icon: UserCircle },
  ],
  warden: [
    { to: '/warden', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/warden/applications', label: 'Applications', icon: ClipboardCheck },
    { to: '/warden/rooms', label: 'Rooms', icon: BedDouble },
    { to: '/warden/students', label: 'Students', icon: Users },
    { to: '/warden/complaints', label: 'Complaints', icon: Wrench },
    { to: '/warden/staff', label: 'Maintenance Staff', icon: HardHat },
    { to: '/warden/visitors', label: 'Visitors', icon: DoorOpen },
    { to: '/warden/announcements', label: 'Announcements', icon: Megaphone },
    { to: '/warden/notifications', label: 'Notifications', icon: Bell },
    { to: '/warden/profile', label: 'Profile', icon: UserCircle },
  ],
  admin: [
    { to: '/admin', label: 'Analytics', icon: LayoutDashboard, end: true },
    { to: '/admin/hostels', label: 'Hostels & Rooms', icon: Building2 },
    { to: '/admin/users', label: 'Users', icon: UserCog },
    { to: '/admin/wardens', label: 'Warden Assignments', icon: KeyRound },
    { to: '/admin/applications', label: 'Applications', icon: ClipboardCheck },
    { to: '/admin/allocations', label: 'Allocations', icon: Users },
    { to: '/admin/fees', label: 'Fees & Payments', icon: Wallet },
    { to: '/admin/complaints', label: 'Complaints', icon: Wrench },
    { to: '/admin/staff', label: 'Maintenance Staff', icon: HardHat },
    { to: '/admin/visitors', label: 'Visitors', icon: DoorOpen },
    { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { to: '/admin/messages', label: 'Contact Messages', icon: Mail },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell },
    { to: '/admin/profile', label: 'Profile', icon: UserCircle },
  ],
}
