import { useEffect, useRef } from 'react'
import Modal from './Modal'
import ModalImage from './ModalImage'

const TOAST_MS = 2000

// A check mark and a title that close themselves after two seconds.
const SuccessToast = ({ title, onDone }) => {
  const doneRef = useRef(onDone)

  useEffect(() => {
    doneRef.current = onDone
  })

  useEffect(() => {
    const timer = setTimeout(() => doneRef.current(), TOAST_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <Modal bare title={title} onClose={onDone}>
      <ModalImage name="checkmark" className="otp-verified-check" />
      <p className="otp-verified-title">{title}</p>
    </Modal>
  )
}

export default SuccessToast
