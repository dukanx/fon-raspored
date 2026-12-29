'use client'
import { useEffect, useState } from 'react'
import BottomNav from '../BottomNav'
import StariMeni from './StariMeni'
export default function Meni() {
  const [staro, setStaro] = useState(false)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setStaro(sessionStorage.getItem('proba_staro') === '1') }, [])
  return staro ? <StariMeni /> : <BottomNav />
}
